'use client';

import React from 'react';
import { X, Command, Keyboard } from 'lucide-react';

interface ShortcutsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShortcutsPanel: React.FC<ShortcutsPanelProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'Space', desc: 'Play / Pause timeline' },
    { key: '← / →', desc: 'Seek 1 second backward / forward' },
    { key: 'K', desc: 'Cycle playback speed (0.25x - 2.0x)' },
    { key: 'Home / End', desc: 'Jump to beginning / end of timeline' },
    { key: 'Ctrl / Cmd + Scroll', desc: 'Zoom Canvas in / out' },
    { key: 'Shift + Drag', desc: 'Pan canvas workspace' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#141414] border border-[#2a2a2a] rounded-2xl w-full max-w-md p-6 shadow-2xl animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-[#222]">
          <div className="flex items-center gap-2.5 text-white font-bold text-sm">
            <Keyboard className="w-4 h-4 text-purple-400" />
            <span>Keyboard Shortcuts</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-[#1e1e1e] py-3">
          {shortcuts.map((s, idx) => (
            <div key={idx} className="flex items-center justify-between py-2.5 text-xs">
              <span className="text-gray-400">{s.desc}</span>
              <kbd className="px-2 py-1 bg-[#222] border border-gray-700 rounded-md font-mono text-[11px] text-purple-300 font-semibold shadow-inner">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-[#222] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#222] hover:bg-[#333] text-white rounded-lg text-xs font-semibold transition"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
