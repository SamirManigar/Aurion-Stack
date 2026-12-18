'use client';

import React from 'react';
import { Sparkles, Video, Mic, Wand2, ArrowRight, X } from 'lucide-react';

interface WelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartNew: () => void;
  onOpenCurator: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ isOpen, onClose, onStartNew, onOpenCurator }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#121212] border border-[#2a2a2a] rounded-2xl w-full max-w-lg p-6 shadow-2xl text-white animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-500/10 border border-purple-500/30 rounded-xl flex items-center justify-center text-purple-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Welcome to VisioScript</h2>
              <p className="text-xs text-gray-400">AI-powered scriptwriting, curation & video auto-editing studio</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 my-6">
          <button
            onClick={() => { onClose(); onStartNew(); }}
            className="p-4 rounded-xl bg-[#1c1c1c] border border-gray-800 hover:border-purple-500/50 hover:bg-[#222] transition text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center mb-3">
              <Video className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white group-hover:text-purple-300">Custom Project</h4>
            <p className="text-[11px] text-gray-400 mt-1">Upload a video, generate voiceover and auto-sync captions</p>
          </button>

          <button
            onClick={() => { onClose(); onOpenCurator(); }}
            className="p-4 rounded-xl bg-[#1c1c1c] border border-gray-800 hover:border-pink-500/50 hover:bg-[#222] transition text-left group"
          >
            <div className="w-8 h-8 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center mb-3">
              <Wand2 className="w-4 h-4" />
            </div>
            <h4 className="text-xs font-bold text-white group-hover:text-pink-300">AI Social Curator</h4>
            <p className="text-[11px] text-gray-400 mt-1">Auto-curate Top 5 viral shorts & reels from social platforms</p>
          </button>
        </div>

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5"
          >
            Get Started <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
