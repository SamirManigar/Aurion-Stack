import { NextResponse } from 'next/server';
import { extractUrlMetadata, downloadAndEncodeClip, UniversalClipMetadata } from '@/core/downloader/videoDownloader';
import { analyzeClipsWithGemini, generateNarrationAudio, CuratedClipResult } from '@/lib/curator/aiCurator';
import { NICHES } from '@/lib/curator/niches';

export const maxDuration = 120; // Allow 2 minutes for download & AI analysis

// Parse raw input into distinct URLs if any
function extractUrlsFromInput(text: string): string[] {
  const urlRegex = /(https?:\/\/[^\s,]+)/g;
  const matches = text.match(urlRegex);
  return matches ? Array.from(new Set(matches)) : [];
}

function isBlockedSpamOrCompilation(title: string, channel: string): boolean {
  const t = (title || "").toLowerCase();
  const c = (channel || "").toLowerCase();

  // 1. Dropshipping & CTA filters
  if (
    /link in bio|link in description|shop now|buy here|order now|order yours|available at|discount code|promo code|sale now|tiktok shop|amazon find.*link/i.test(t) ||
    /link in bio|shop now|dropship/i.test(c)
  ) {
    return true;
  }

  // 2. Pre-existing countdown & compilation filters
  if (
    /top\s*10|top\s*5|countdown|compilation|part\s*[1-9]|volume\s*[1-9]|best of 20\d\d/i.test(t) ||
    /compilation|top 10|countdown|best moments/i.test(c)
  ) {
    return true;
  }

  return false;
}

/**
 * Filter search candidates with Groq Llama 3.3 to remove spam, dropshipping ads, and pre-made compilations
 */
async function filterCandidatesWithGroq(candidates: UniversalClipMetadata[]): Promise<UniversalClipMetadata[]> {
  // First, apply fast regex filter to weed out obvious spam & compilations
  const cleanList = candidates.filter(c => !isBlockedSpamOrCompilation(c.title, c.channelTitle));
  if (cleanList.length === 0) return candidates.slice(0, 5); // fallback if all were filtered

  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) return cleanList;

  const payload = cleanList.map(c => ({ id: c.id, title: c.title, channel: c.channelTitle }));
  const prompt = `You are a strict viral video curator for an automated compilation pipeline.
Filter out spam, dropshipping commercials, and pre-existing countdowns.

REMOVE ANY clip that:
1. Is a dropshipping product commercial or affiliate advertisement (e.g. "Buy this now", "Link in bio", "Amazon must have", product ad).
2. Is a pre-existing countdown compilation someone else already made (e.g., "Top 10", "Top 5", countdown series, part 1/2).
3. Is an AI reddit text-to-speech slideshow.

KEEP ONLY:
- Authentic viral moments, impressive feats, genuine product/tech showcases, hilarious clips, or satisfying stunts.

Clips to evaluate:
${JSON.stringify(payload, null, 2)}

Return JSON: { "allowed_ids": ["id1", "id2", ...] }`;

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const parsed = JSON.parse(data.choices[0].message.content);
      if (Array.isArray(parsed.allowed_ids)) {
        const allowed = new Set(parsed.allowed_ids);
        const filtered = cleanList.filter(c => allowed.has(c.id));
        return filtered.length > 0 ? filtered : cleanList;
      }
    }
  } catch (e) {
    console.warn("[curate] Groq filter error:", e);
  }

  return cleanList;
}

/**
 * Programmatically constructs the narration with the exact rank intro to guarantee zero desync!
 */
function formatCountdownNarration(rank: number, total: number, commentaryBody: string): string {
  // Strip any accidental rank numbers or countdown phrases the LLM might have written
  let clean = (commentaryBody || "")
    .replace(/^(at\s+)?(number|rank|#)\s*\d+[,:\s-]*/i, "")
    .replace(/^(and\s+)?at\s+our\s+top\s+spot[,:\s-]*/i, "")
    .replace(/^(kicking\s+us\s+off\s+at|coming\s+in\s+(hot\s+)?at|sliding\s+into)\s+(number|rank|#)?\s*\d+[,:\s-]*/i, "")
    .trim();

  if (!clean) clean = "Check out this incredible viral moment.";
  clean = clean.charAt(0).toUpperCase() + clean.slice(1);

  let prefix = "";
  if (rank === 1) {
    prefix = "And at our top spot, number one: ";
  } else if (rank === total) {
    prefix = `Kicking us off at number ${rank}: `;
  } else if (rank === 2) {
    prefix = "Coming in hot at number two: ";
  } else if (rank === 3) {
    prefix = "Sliding into number three: ";
  } else {
    prefix = `At number ${rank}: `;
  }

  return `${prefix}${clean}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    // ─────────────────────────────────────────────────────────────
    // 1. SEARCH OR EXTRACT URLS
    // ─────────────────────────────────────────────────────────────
    if (action === "search_or_extract") {
      const { query, niche, subNiche } = body;
      const detectedUrls = extractUrlsFromInput(query || "");

      // If user pasted one or more direct URLs (Instagram Reel, TikTok, YouTube Shorts, X)
      if (detectedUrls.length > 0) {
        console.log(`[curate] Extracting metadata for ${detectedUrls.length} direct URLs...`);
        const results = await Promise.allSettled(
          detectedUrls.map(url => extractUrlMetadata(url))
        );

        const clips: UniversalClipMetadata[] = results
          .filter((r): r is PromiseFulfilledResult<UniversalClipMetadata> => r.status === "fulfilled")
          .map(r => r.value);

        return NextResponse.json({
          type: "direct_urls",
          clips,
        });
      }

      // If text search topic, fetch via YouTube Data API or fallback search
      const ytApiKey = process.env.YOUTUBE_DATA_API_KEY || process.env.YOUTUBE_API_KEY;
      const cleanSubNiche = subNiche && subNiche !== "All Sub-Niches" ? subNiche : "";
      const searchQuery = `${query} ${cleanSubNiche} -compilation -top10 -"link in bio"`.trim();

      if (ytApiKey) {
        const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(searchQuery + " shorts")}&type=video&videoDuration=short&maxResults=16&key=${ytApiKey}`;
        const searchRes = await fetch(searchUrl);
        const searchData = await searchRes.json();

        if (searchData.items) {
          const videoIds = searchData.items.map((it: any) => it.id?.videoId).filter(Boolean);
          const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet,statistics&id=${videoIds.join(",")}&key=${ytApiKey}`;
          const detailsRes = await fetch(detailsUrl);
          const detailsData = await detailsRes.json();

          const candidates: UniversalClipMetadata[] = (detailsData.items || []).map((it: any) => ({
            id: it.id,
            sourceUrl: `https://www.youtube.com/watch?v=${it.id}`,
            platform: "youtube" as const,
            title: it.snippet.title,
            durationSeconds: 30, // approximate or parse ISO duration
            thumbnailUrl: it.snippet.thumbnails?.high?.url || it.snippet.thumbnails?.default?.url || "",
            channelTitle: it.snippet.channelTitle,
          }));

          const filtered = await filterCandidatesWithGroq(candidates);
          return NextResponse.json({ type: "search_results", clips: filtered });
        }
      }

      // Fallback: If no YouTube Data API key is set, use yt-dlp search directly!
      console.log(`[curate] Using yt-dlp to search for: "${searchQuery}"...`);
      const { execFile } = await import("child_process");
      const { promisify } = await import("util");
      const path = await import("path");
      const execFileAsync = promisify(execFile);
      const ytdlpBin = path.join(process.cwd(), "node_modules", "youtube-dl-exec", "bin", process.platform === "win32" ? "yt-dlp.exe" : "yt-dlp");

      const { stdout } = await execFileAsync(ytdlpBin, [
        `ytsearch10:${searchQuery} #shorts`,
        "--dump-json",
        "--no-playlist",
        "--no-warnings",
      ]);

      const lines = stdout.trim().split("\n").filter(Boolean);
      const candidates: UniversalClipMetadata[] = [];
      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          candidates.push({
            id: data.id,
            sourceUrl: data.webpage_url || `https://www.youtube.com/watch?v=${data.id}`,
            platform: "youtube",
            title: data.title || "Curated Clip",
            durationSeconds: Math.round(data.duration || 15),
            thumbnailUrl: data.thumbnail || "",
            channelTitle: data.uploader || data.channel || "Creator",
          });
        } catch {}
      }

      const filtered = await filterCandidatesWithGroq(candidates);
      return NextResponse.json({ type: "search_results", clips: filtered });
    }

    // ─────────────────────────────────────────────────────────────
    // 2. ANALYZE AND GENERATE COMPILATION
    // ─────────────────────────────────────────────────────────────
    if (action === "analyze_and_generate") {
      const { clips: rawClips, topic, voiceId, niche, subNiche } = body;
      if (!Array.isArray(rawClips) || rawClips.length === 0) {
        return NextResponse.json({ error: "No clips provided" }, { status: 400 });
      }

      console.log(`⚡ [curate] Starting compilation pipeline for ${rawClips.length} clips (Topic: "${topic}", Niche: "${niche || 'General'}")...`);

      // 1. Download and re-encode all clips in parallel to constant 30fps MP4
      const downloadedClips = await Promise.all(
        rawClips.map(async (c: UniversalClipMetadata) => {
          const { localPath, localUrl, duration } = await downloadAndEncodeClip(c.sourceUrl, c.id);
          return {
            ...c,
            localPath,
            localUrl,
            durationSeconds: duration > 0 ? duration : c.durationSeconds,
          };
        })
      );

      // 2. Multimodal AI Analysis with Gemini 2.5 Flash
      console.log(`🤖 [curate] Sending ${downloadedClips.length} clips to Gemini 2.5 Flash (Niche: "${niche || 'General'}")...`);
      const analysisResults = await analyzeClipsWithGemini(downloadedClips, niche, subNiche, topic);

      // 3. Map clips with Gemini analysis results
      const mapped = downloadedClips.map((clip, idx) => {
        const analysis = analysisResults.find(a => a.clipIndex === idx + 1) || analysisResults[idx] || {
          startSeconds: 0,
          endSeconds: Math.min(15, clip.durationSeconds),
          rank: downloadedClips.length - idx,
          overlayText: clip.title.slice(0, 30),
          commentaryBody: clip.title.slice(0, 60),
        };
        return { clip, analysis };
      });

      // 4. Sort clips in countdown order: from highest rank (e.g. #6) down to #1 (grand finale climax)
      mapped.sort((a, b) => (b.analysis.rank || 0) - (a.analysis.rank || 0));

      // 5. Assign strictly consecutive ranks and programmatically build synchronized narration!
      const totalClips = mapped.length;
      const curatedClips: CuratedClipResult[] = await Promise.all(
        mapped.map(async ({ clip, analysis }, seqIdx) => {
          // Strictly consecutive rank from total down to 1:
          const assignedRank = totalClips - seqIdx;

          // Programmatically construct narration with the exact assigned rank:
          const narrationScript = formatCountdownNarration(
            assignedRank,
            totalClips,
            analysis.commentaryBody || clip.title
          );

          // Generate ElevenLabs voiceover for this EXACT synchronized rank hook
          let narrationAudioUrl: string | null = null;
          try {
            narrationAudioUrl = await generateNarrationAudio(clip.id, narrationScript, voiceId);
          } catch (err) {
            console.warn(`[curate] Failed to generate narration audio for clip ${clip.id}:`, err);
          }

          return {
            id: clip.id,
            sourceUrl: clip.sourceUrl,
            localVideoUrl: clip.localUrl,
            title: clip.title,
            startSeconds: analysis.startSeconds,
            endSeconds: analysis.endSeconds,
            rank: assignedRank,
            overlayText: (analysis.overlayText || clip.title.slice(0, 25)).toUpperCase(),
            narrationScript,
            narrationAudioUrl: narrationAudioUrl || undefined,
            channelTitle: clip.channelTitle,
            thumbnailUrl: clip.thumbnailUrl,
          };
        })
      );

      return NextResponse.json({
        success: true,
        topic: topic || "AI Viral Compilation",
        clips: curatedClips,
      });
    }

    // ─────────────────────────────────────────────────────────────
    // 3. TRENDING SUGGESTIONS
    // ─────────────────────────────────────────────────────────────
    if (action === "suggestions") {
      const { niche, subNiche } = body;
      const groqKey = process.env.GROQ_API_KEY;
      if (!groqKey) {
        return NextResponse.json({ suggestions: ["Top 5 streamer rage moments", "Insane gaming clutches", "Funniest comedy crowd work"] });
      }

      const prompt = `Generate 5 viral YouTube Shorts / TikTok compilation topic ideas for:
Niche: ${niche || "General"}
Sub-Niche: ${subNiche || "General"}

Return ONLY a JSON array of 5 short strings (max 6 words each).
Example: ["Funniest GTA RP Fails", "Best Heckler Destructions", "Top 5 Insane Comebacks"]`;

      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const content = JSON.parse(data.choices[0].message.content);
        const list = Array.isArray(content) ? content : content.topics || content.suggestions || Object.values(content)[0];
        if (Array.isArray(list)) {
          return NextResponse.json({ suggestions: list });
        }
      }

      return NextResponse.json({ suggestions: ["Top 5 Streamer Fails", "Viral Challenge Moments", "Wildest Podcast Takes"] });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("[curate] Fatal error:", error);
    return NextResponse.json({ error: error.message || "Failed to process curation request" }, { status: 500 });
  }
}
