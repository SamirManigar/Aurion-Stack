'use client';

import React, { useState, useEffect } from 'react';
import { X, Sparkles, Search, Link2, Play, Check, Loader2, ArrowRight, Video, Flame, Film, Music, CheckCircle2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { NICHES, NICHE_KEYS } from '@/lib/curator/niches';
import type { UniversalClipMetadata } from '@/core/downloader/videoDownloader';
import type { CuratedClipResult } from '@/lib/curator/aiCurator';

interface CuratorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CuratorModal: React.FC<CuratorModalProps> = ({ isOpen, onClose }) => {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'search' | 'direct_urls'>('search');
  const [query, setQuery] = useState('');
  const [directUrlsInput, setDirectUrlsInput] = useState('');
  const [selectedNiche, setSelectedNiche] = useState('All Niches');
  const [selectedSubNiche, setSelectedSubNiche] = useState('All Sub-Niches');

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);

  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<UniversalClipMetadata[]>([]);
  const [selectedClipIds, setSelectedClipIds] = useState<Set<string>>(new Set());

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Load trending suggestions when niche changes
  useEffect(() => {
    if (!isOpen) return;

    setIsLoadingSuggestions(true);
    fetch('/api/ai/curate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'suggestions',
        niche: selectedNiche,
        subNiche: selectedSubNiche,
      }),
    })
      .then(res => res.json())
      .then(data => {
        if (data.suggestions) setSuggestions(data.suggestions);
      })
      .catch(console.error)
      .finally(() => setIsLoadingSuggestions(false));
  }, [isOpen, selectedNiche, selectedSubNiche]);

  if (!isOpen) return null;

  // Handle Search or Link Extraction
  const handlePerformSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const res = await fetch('/api/ai/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'search_or_extract',
          query: searchQuery,
          niche: selectedNiche,
          subNiche: selectedSubNiche,
        }),
      });

      const data = await res.json();
      if (data.clips) {
        setResults(data.clips);
        setSelectedClipIds(new Set(data.clips.map((c: UniversalClipMetadata) => c.id)));
      } else if (data.error) {
        alert(data.error);
      }
    } catch (err) {
      console.error(err);
      alert('Failed to fetch video candidates.');
    } finally {
      setIsSearching(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedClipIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Generate compilation and create VisioScript project
  const handleGenerateCompilation = async () => {
    const chosenClips = results.filter(r => selectedClipIds.has(r.id));
    if (chosenClips.length === 0) return;

    setIsGenerating(true);
    setGenerationStep('1/3 Downloading and standardizing clips to 30fps...');

    try {
      setGenerationStep('2/3 Gemini 2.5 Flash analyzing visual frames for peak moments...');
      const res = await fetch('/api/ai/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze_and_generate',
          clips: chosenClips,
          topic: query.trim() || 'AI Countdown Compilation',
          niche: selectedNiche,
          subNiche: selectedSubNiche,
        }),
      });

      setGenerationStep('3/3 ElevenLabs generating transformative voiceover...');
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to generate compilation');
      }

      const curatedClips: CuratedClipResult[] = data.clips;
      const projectId = Math.random().toString(36).substring(7);

      // Map to VisioScript multi-clip project format
      const primaryClip = curatedClips[0];
      const totalCompilationDuration = curatedClips.reduce(
        (acc, c) => acc + Math.max(0.5, c.endSeconds - c.startSeconds),
        0
      );

      // Multi-clip timeline sequence with precise Gemini highlight trims
      const timelineClips = curatedClips.map(c => ({
        id: c.id,
        url: c.localVideoUrl,
        title: c.title,
        start: c.startSeconds,
        end: c.endSeconds,
        rank: c.rank,
        overlayText: (c.overlayText || 'HIGHLIGHT').toUpperCase(),
        narrationScript: c.narrationScript,
        narrationAudioUrl: c.narrationAudioUrl,
        thumbnail: c.thumbnailUrl,
        channelTitle: c.channelTitle,
      }));

      const projectData = {
        id: projectId,
        name: `Top ${curatedClips.length}: ${data.topic}`,
        originalVideoUrl: primaryClip?.localVideoUrl || null,
        clips: timelineClips,
        mediaLibrary: curatedClips.map(c => ({
          id: c.id,
          url: c.localVideoUrl,
          type: 'video',
          name: `[Rank #${c.rank}] ${c.title}`,
          duration: c.endSeconds - c.startSeconds,
          thumbnail: c.thumbnailUrl,
        })),
        generatedScript: curatedClips.map(c => `#${c.rank}: ${c.narrationScript}`).join('\n\n'),
        captions: [], // Clean video: sleek rank badge overlay in composition handles rank intro!
        audioUrl: primaryClip?.narrationAudioUrl || null,
        audioDuration: null,
        bgmUrl: '/audio/bgm-viral.wav',
        bgmVolume: 0.18,
        enableAntiCopyright: true,
        voiceSettings: {
          voiceId: 'pNInz6obpgDQGcFmaJgB',
          speed: 1.0,
          pitch: 1.0,
          stability: 0.5,
          similarityBoost: 0.75,
        },
        defaultCaptionStyle: {
          color: '#FFFFFF',
          fontSize: 32,
          fontFamily: 'Inter, sans-serif',
          fontWeight: 'bold',
          textAlign: 'center',
          backgroundColor: 'rgba(0,0,0,0.6)',
          position: 'bottom',
          opacity: 1,
        },
        duration: Math.max(1, totalCompilationDuration),
        lastSaved: new Date(),
      };

      // Save to localStorage so VisioScript loads it immediately
      const existingProjects = JSON.parse(localStorage.getItem('aura-projects') || '[]');
      const newProjectListItem = {
        id: projectId,
        name: projectData.name,
        thumbnail: primaryClip?.thumbnailUrl || '',
        lastEdited: new Date(),
        duration: projectData.duration,
      };

      localStorage.setItem('aura-projects', JSON.stringify([newProjectListItem, ...existingProjects]));
      localStorage.setItem(`aura-project-${projectId}`, JSON.stringify(projectData));

      // Close modal and navigate to editor
      onClose();
      router.push(`/project/${projectId}`);
    } catch (err: any) {
      console.error(err);
      alert('Error generating compilation: ' + err.message);
    } finally {
      setIsGenerating(false);
      setGenerationStep('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-[#111318] border border-white/10 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Header */}
        <div className="p-6 border-b border-[#222] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/20 text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                AI Viral Compilation Curator
                <span className="text-[10px] bg-purple-500/20 text-purple-400 font-semibold px-2 py-0.5 rounded-full border border-purple-500/30">Multi-Platform</span>
              </h2>
              <p className="text-xs text-gray-400">Source from Instagram Reels, TikTok, YouTube Shorts & compile into ranked 9:16 videos</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#1e1e1e] hover:bg-[#2e2e2e] text-gray-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4 flex gap-3 border-b border-[#222]">
          <button
            onClick={() => setActiveTab('search')}
            className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'search'
                ? 'border-purple-500 text-purple-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <Search className="w-4 h-4" /> Niche & Topic Search
          </button>
          <button
            onClick={() => setActiveTab('direct_urls')}
            className={`pb-3 text-sm font-semibold flex items-center gap-2 border-b-2 transition ${
              activeTab === 'direct_urls'
                ? 'border-purple-500 text-purple-400'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <Link2 className="w-4 h-4" /> Paste Reels / TikTok Links
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'search' ? (
            <div className="space-y-4">
              {/* Niche Dropdowns */}
              <div className="flex flex-wrap gap-3">
                <select
                  value={selectedNiche}
                  onChange={e => {
                    setSelectedNiche(e.target.value);
                    setSelectedSubNiche(NICHES[e.target.value]?.[0] || 'All Sub-Niches');
                  }}
                  className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-purple-500 cursor-pointer"
                >
                  {NICHE_KEYS.map(niche => (
                    <option key={niche} value={niche}>{niche}</option>
                  ))}
                </select>

                {NICHES[selectedNiche]?.length > 0 && selectedNiche !== 'All Niches' && (
                  <select
                    value={selectedSubNiche}
                    onChange={e => setSelectedSubNiche(e.target.value)}
                    className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-purple-500 cursor-pointer"
                  >
                    {NICHES[selectedNiche].map(sub => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                )}
              </div>

              {/* Search Bar */}
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handlePerformSearch(query);
                }}
                className="flex gap-3"
              >
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <input
                    type="text"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="e.g. Top 5 funniest streamer fails..."
                    className="w-full bg-[#181818] border border-[#282828] rounded-xl pl-11 pr-4 py-3 text-sm text-white focus:outline-none focus:border-purple-500 transition"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearching || !query.trim()}
                  className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl transition flex items-center gap-2 text-sm"
                >
                  {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search Clips'}
                </button>
              </form>

              {/* Suggestions */}
              {suggestions.length > 0 && (
                <div className="space-y-2">
                  <span className="text-xs text-gray-500 font-semibold flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-orange-400" /> Trending Topics:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setQuery(s);
                          handlePerformSearch(s);
                        }}
                        className="text-xs bg-[#1a1a1a] hover:bg-[#252525] border border-[#2a2a2a] hover:border-purple-500/50 text-gray-300 px-3 py-1.5 rounded-lg transition"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Direct URLs Tab */
            <div className="space-y-4">
              <p className="text-xs text-gray-400">
                Paste links to any <strong>Instagram Reels, TikToks, YouTube Shorts, or X videos</strong> (one per line or separated by commas):
              </p>
              <textarea
                value={directUrlsInput}
                onChange={e => setDirectUrlsInput(e.target.value)}
                placeholder="https://www.instagram.com/reel/C8XYZ...&#10;https://www.tiktok.com/@creator/video/...&#10;https://www.youtube.com/shorts/..."
                rows={4}
                className="w-full bg-[#181818] border border-[#282828] rounded-xl p-4 text-sm text-white focus:outline-none focus:border-purple-500 transition font-mono text-xs"
              />
              <button
                onClick={() => handlePerformSearch(directUrlsInput)}
                disabled={isSearching || !directUrlsInput.trim()}
                className="bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold px-6 py-2.5 rounded-xl transition flex items-center gap-2 text-sm"
              >
                {isSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Extract & Inspect Clips'}
              </button>
            </div>
          )}

          {/* Results Grid */}
          {results.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-[#222]">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  Select Clips for Compilation ({selectedClipIds.size} of {results.length} chosen)
                </h3>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {results.map(clip => {
                  const isSelected = selectedClipIds.has(clip.id);
                  return (
                    <div
                      key={clip.id}
                      onClick={() => toggleSelect(clip.id)}
                      className={`relative rounded-xl overflow-hidden border-2 cursor-pointer transition group bg-[#161616] ${
                        isSelected
                          ? 'border-purple-500 shadow-lg shadow-purple-500/20'
                          : 'border-[#262626] hover:border-[#3a3a3a]'
                      }`}
                    >
                      <div className="aspect-video relative overflow-hidden bg-black">
                        {clip.thumbnailUrl ? (
                          <img src={clip.thumbnailUrl} alt={clip.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">No Preview</div>
                        )}

                        {/* Platform Badge */}
                        <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white tracking-wider">
                          {clip.platform}
                        </div>

                        {/* Checkbox badge */}
                        <div className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center border ${
                          isSelected ? 'bg-purple-600 border-purple-400 text-white' : 'border-white/50 bg-black/50'
                        }`}>
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>

                        {/* Duration */}
                        <div className="absolute bottom-1 right-2 text-[10px] bg-black/80 px-1.5 py-0.5 rounded text-gray-300 font-mono">
                          {clip.durationSeconds}s
                        </div>
                      </div>

                      <div className="p-2.5">
                        <p className="text-xs font-semibold text-white line-clamp-2 leading-snug">{clip.title}</p>
                        <p className="text-[10px] text-gray-400 mt-1 truncate">{clip.channelTitle}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-6 border-t border-white/10 bg-[#0D0F14] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-gray-400">
            {isGenerating ? (
              <span className="flex items-center gap-2 text-purple-400 animate-pulse font-medium">
                <Loader2 className="w-4 h-4 animate-spin" />
                {generationStep}
              </span>
            ) : (
              <span>Recommended: Select 3 to 5 clips for a 45–60s countdown Short</span>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              disabled={isGenerating}
              className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white transition"
            >
              Cancel
            </button>

            <button
              onClick={handleGenerateCompilation}
              disabled={isGenerating || selectedClipIds.size === 0}
              className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 disabled:opacity-50 text-white font-bold px-6 py-2.5 rounded-xl transition text-xs shadow-lg shadow-purple-600/30 flex items-center gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Generating AI Compilation...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" /> ⚡ Create Studio Project ({selectedClipIds.size})
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
