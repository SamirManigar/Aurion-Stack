'use client';

import React, { useState } from 'react';
import { Sparkles, Link2, Download, Loader2, CheckCircle2, Film } from 'lucide-react';
import { useTimelineStore } from '@/core/stores/useTimelineStore';

export const CuratorPanel = ({ onOpenCuratorModal }: { onOpenCuratorModal: () => void }) => {
  const [urlInput, setUrlInput] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const { addDirectMediaItem } = useTimelineStore();

  const handleImportSingleUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = urlInput.trim();
    if (!url) return;

    setIsImporting(true);
    setStatusMessage('Extracting info from platform...');

    try {
      // 1. Extract metadata
      const res = await fetch('/api/ai/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'search_or_extract',
          query: url,
        }),
      });

      const data = await res.json();
      if (!data.clips || data.clips.length === 0) {
        throw new Error(data.error || 'Could not find video at this URL');
      }

      const clip = data.clips[0];
      setStatusMessage('Downloading & standardizing to 30fps...');

      // 2. Download and encode clip
      const generateRes = await fetch('/api/ai/curate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze_and_generate',
          clips: [clip],
          topic: clip.title,
        }),
      });

      const genData = await generateRes.json();
      if (!genData.success || !genData.clips || genData.clips.length === 0) {
        throw new Error(genData.error || 'Failed to download clip');
      }

      const curated = genData.clips[0];

      // 3. Add directly into project
      addDirectMediaItem({
        id: curated.id,
        url: curated.localVideoUrl,
        type: 'video',
        name: curated.title,
        duration: curated.endSeconds - curated.startSeconds,
        thumbnail: curated.thumbnailUrl,
      });

      setStatusMessage('✅ Successfully added to project!');
      setUrlInput('');
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err: any) {
      console.error(err);
      setStatusMessage('❌ Error: ' + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#141414]">
      {/* Panel Header */}
      <div className="p-5 border-b border-[#1f1f1f] sticky top-0 bg-[#141414] z-10 flex justify-between items-center">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-400" />
            Social Video Curator
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">Import directly from Instagram, TikTok & YouTube</p>
        </div>
      </div>

      <div className="p-4 flex-1 overflow-y-auto space-y-6">
        {/* Full Compilation Generator Card */}
        <div className="rounded-xl p-4 bg-gradient-to-br from-purple-900/30 via-pink-900/20 to-transparent border border-purple-500/30 space-y-3">
          <div className="flex items-center gap-2 text-purple-300 font-bold text-xs uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            Auto-Compilation Studio
          </div>
          <p className="text-xs text-gray-300 leading-relaxed">
            Search viral niches or paste multiple links. Gemini 2.5 Flash finds peak moments, ranks them, and ElevenLabs adds commentary.
          </p>
          <button
            onClick={onOpenCuratorModal}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition shadow-lg shadow-purple-600/20 flex items-center justify-center gap-2"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Launch AI Compilation Curator
          </button>
        </div>

        {/* Quick URL Import */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" /> Quick Import Link
            </span>
          </div>

          <form onSubmit={handleImportSingleUrl} className="space-y-3">
            <input
              type="text"
              value={urlInput}
              onChange={e => setUrlInput(e.target.value)}
              placeholder="Paste Instagram Reel, TikTok, Shorts link..."
              className="w-full bg-[#1c1c1c] border border-gray-800 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-purple-500 transition font-mono"
            />

            <button
              type="submit"
              disabled={isImporting || !urlInput.trim()}
              className="w-full bg-[#202020] hover:bg-[#282828] border border-gray-700 hover:border-purple-500/50 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition flex items-center justify-center gap-2"
            >
              {isImporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                  Importing Clip...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Download & Add to Project
                </>
              )}
            </button>
          </form>

          {statusMessage && (
            <p className={`text-[11px] p-2.5 rounded-lg border ${
              statusMessage.startsWith('✅')
                ? 'bg-green-500/10 border-green-500/30 text-green-300'
                : statusMessage.startsWith('❌')
                ? 'bg-red-500/10 border-red-500/30 text-red-300'
                : 'bg-purple-500/10 border-purple-500/30 text-purple-300'
            }`}>
              {statusMessage}
            </p>
          )}
        </div>

        {/* Supported Platforms Notice */}
        <div className="border border-gray-800 rounded-xl p-3 bg-[#181818] space-y-2">
          <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Supported Platforms</span>
          <div className="flex flex-wrap gap-2 text-[10px] text-gray-400">
            <span className="bg-black/50 px-2 py-0.5 rounded border border-gray-800">📸 Instagram Reels</span>
            <span className="bg-black/50 px-2 py-0.5 rounded border border-gray-800">🎵 TikTok</span>
            <span className="bg-black/50 px-2 py-0.5 rounded border border-gray-800">▶️ YouTube Shorts</span>
            <span className="bg-black/50 px-2 py-0.5 rounded border border-gray-800">🐦 Twitter / X</span>
          </div>
        </div>
      </div>
    </div>
  );
};
