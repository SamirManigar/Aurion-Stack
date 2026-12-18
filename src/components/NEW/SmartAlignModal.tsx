import React from 'react';
import { Zap, RefreshCw, Mic, FileText, X, Sparkles } from 'lucide-react';

interface SmartAlignModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: () => void;
  isProcessing?: boolean;
}

const SmartAlignModal: React.FC<SmartAlignModalProps> = ({
  isOpen,
  onClose,
  onApply,
  isProcessing = false
}) => {

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 animate-in fade-in duration-200">
      <div className="bg-[#1a1a1a] border border-cyan-500/30 rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl shadow-cyan-900/20 scale-100 animate-in zoom-in-95 duration-200">

        {/* Header */}
        <div className="flex items-start gap-4 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 rounded-xl flex items-center justify-center flex-shrink-0 border border-cyan-500/30">
            <Zap className="w-6 h-6 text-cyan-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-white mb-1">Smart Align</h3>
            <p className="text-sm text-gray-400 leading-relaxed">
              AI-powered auto-optimization for perfect video sync
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="text-gray-500 hover:text-white transition p-1 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* What it does */}
        <div className="mb-6 space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">What happens:</p>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Analyzes Your Voiceover</p>
              <p className="text-xs text-gray-500">Deep analysis of speech rate and pacing</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Regenerates Script</p>
              <p className="text-xs text-gray-500">Optimized to match your video duration</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-green-500/10 flex items-center justify-center flex-shrink-0">
              <Mic className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Regenerates Voiceover</p>
              <p className="text-xs text-gray-500">New audio perfectly synced to video</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-yellow-500/10 flex items-center justify-center flex-shrink-0">
              <RefreshCw className="w-4 h-4 text-yellow-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-white">Regenerates Captions</p>
              <p className="text-xs text-gray-500">Word-perfect timing with Deepgram</p>
            </div>
          </div>
        </div>

        {/* Warning */}
        <div className="mb-6 p-3 bg-yellow-500/5 border border-yellow-500/20 rounded-lg">
          <p className="text-xs text-yellow-400">
            ⚠️ This will replace your current script, voiceover, and captions. Make sure you're ready!
          </p>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-3 bg-[#252525] hover:bg-[#303030] text-white rounded-xl text-sm font-bold transition"
            disabled={isProcessing}
          >
            Cancel
          </button>
          <button
            onClick={onApply}
            disabled={isProcessing}
            className="flex-[2] px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 disabled:from-gray-600 disabled:to-gray-700 text-white rounded-xl text-sm font-bold transition shadow-lg shadow-cyan-900/20 flex items-center justify-center gap-2"
          >
            {isProcessing ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-white" />
                Start Auto-Optimization
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
};

export default SmartAlignModal;