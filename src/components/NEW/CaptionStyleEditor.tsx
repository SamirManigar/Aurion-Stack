import React from 'react';
import {
  Palette,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ChevronDown,
  Minus,
  Plus,
  ArrowUpToLine,
  ArrowDownToLine,
  ScanLine,
  Sparkles,
} from 'lucide-react';
import type { CaptionPreset, CaptionStyle } from '@/core/stores/useTimelineStore';
import { CAPTION_PRESET_STYLES } from '@/components/modals/EditorialReelModal';

const CaptionStyleEditor = ({
  style,
  onChange,
}: {
  style: CaptionStyle;
  onChange: (updates: Partial<CaptionStyle>) => void;
}) => {
  const fonts = ['Inter', 'Inter Tight', 'Fraunces', 'DM Sans', 'Georgia', 'Arial', 'Helvetica'];
  const presetColors = ['#FFFFFF', '#F5C443', '#4F9CF0', '#FACC15', '#10B981', '#EF4444'];
  const highlightColors = ['#F5C443', '#FFD60A', '#4F9CF0', '#34D399', '#FFE600', '#FB7185', '#93C5FD'];

  const adjustFontSize = (delta: number) => {
    const newSize = Math.min(80, Math.max(14, Math.round((style.fontSize || 44) + delta)));
    onChange({ fontSize: newSize });
  };

  const highlightCol = style.highlightColor || '#F5C443';
  const isBorderless =
    !style.backgroundColor ||
    style.backgroundColor === 'transparent' ||
    style.preset === 'editorial-gold' ||
    style.preset === 'warm-serif' ||
    style.preset === 'clean-tech' ||
    style.preset === 'minimal-white' ||
    style.preset === 'emerald-deen' ||
    style.preset === 'royal-cream' ||
    style.preset === 'bold-impact';

  return (
    <div className="bg-[#141414] p-4 space-y-5 border-b border-[#1f1f1f]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Palette className="w-4 h-4 text-purple-500" />
          Caption Style
        </h3>
        <button
          onClick={() => onChange(CAPTION_PRESET_STYLES['editorial-gold'].style)}
          className="text-[10px] text-gray-500 hover:text-white transition"
        >
          Reset Pro Default
        </button>
      </div>

      {/* 1-Click Pro Presets */}
      <div className="space-y-2">
        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-400" /> Pro Presets
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(CAPTION_PRESET_STYLES) as CaptionPreset[]).map((key) => {
            const p = CAPTION_PRESET_STYLES[key];
            const active = style.preset === key;
            const hasPill =
              p.style.backgroundColor && p.style.backgroundColor !== 'transparent';
            return (
              <button
                key={key}
                type="button"
                onClick={() => onChange(p.style)}
                className={`px-2.5 py-2 rounded-lg border text-left transition flex items-center justify-between gap-1.5 ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-amber-200'
                    : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-300 hover:border-gray-600'
                }`}
              >
                <span className="text-[11px] font-bold truncate">{p.label}</span>
                <span
                  className={`w-3 h-3 rounded-full shrink-0 border ${
                    hasPill ? 'border-white/50' : 'border-white/20'
                  }`}
                  style={{ backgroundColor: p.style.highlightColor || p.style.color }}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Typography Section */}
      <div className="space-y-2.5">
        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Typography</label>

        <div className="relative group">
          <select
            value={style.fontFamily.split(',')[0].replace(/['"]/g, '').trim()}
            onChange={(e) => {
              const f = e.target.value;
              const fallback = f === 'Fraunces' || f === 'Georgia' ? 'serif' : 'sans-serif';
              onChange({ fontFamily: `${f}, ${fallback}` });
            }}
            className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg pl-3 pr-8 py-2 text-xs text-white appearance-none focus:border-purple-500 outline-none transition"
          >
            {fonts.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500 pointer-events-none" />
        </div>

        <div className="flex gap-2">
          <div className="flex-1 bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg flex items-center justify-between p-1">
            <button
              type="button"
              onClick={() => adjustFontSize(-1)}
              className="p-1.5 hover:bg-[#252525] rounded text-gray-300 hover:text-white transition"
              title="Decrease size by 1"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-0.5">
              <input
                type="number"
                min={14}
                max={80}
                step={1}
                value={Math.round(style.fontSize || 44)}
                onChange={(e) => {
                  const n = Math.round(Number(e.target.value));
                  if (!Number.isNaN(n)) {
                    onChange({ fontSize: Math.min(80, Math.max(14, n)) });
                  }
                }}
                className="w-11 bg-transparent text-xs font-mono font-bold text-white text-center outline-none focus:bg-[#252525] rounded py-0.5"
                title="Caption font size (px)"
              />
              <span className="text-[10px] text-gray-500">px</span>
            </div>
            <button
              type="button"
              onClick={() => adjustFontSize(1)}
              className="p-1.5 hover:bg-[#252525] rounded text-gray-300 hover:text-white transition"
              title="Increase size by 1"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={() => onChange({ fontWeight: style.fontWeight === 'bold' ? 'normal' : 'bold' })}
            className={`px-3 rounded-lg text-xs font-bold transition border ${
              style.fontWeight === 'bold'
                ? 'bg-purple-500/10 border-purple-500 text-purple-400'
                : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-400 hover:border-gray-600'
            }`}
          >
            B
          </button>

          <button
            onClick={() => onChange({ shadow: !(style.shadow !== false) })}
            className={`px-2.5 rounded-lg text-[10px] font-bold transition border ${
              style.shadow !== false
                ? 'bg-amber-500/10 border-amber-500/50 text-amber-300'
                : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-400'
            }`}
            title="Drop Shadow"
          >
            Shadow
          </button>
        </div>

        <div className="flex bg-[#1a1a1a] p-1 rounded-lg border border-[#2a2a2a]">
          {(['left', 'center', 'right'] as const).map((align) => (
            <button
              key={align}
              onClick={() => onChange({ textAlign: align })}
              className={`flex-1 py-1.5 flex justify-center rounded-md transition ${
                style.textAlign === align ? 'bg-[#2a2a2a] text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {align === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
              {align === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
              {align === 'right' && <AlignRight className="w-3.5 h-3.5" />}
            </button>
          ))}
        </div>
      </div>

      {/* Colors Section */}
      <div className="space-y-3">
        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">
          Text, Word Highlight &amp; Backdrop
        </label>

        {/* Active Word Highlight */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] text-gray-400">Active Word Highlight</span>
            <span className="text-[10px] font-mono text-gray-500">{highlightCol}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {highlightColors.map((c) => (
              <button
                key={c}
                onClick={() => onChange({ highlightColor: c })}
                className={`w-5 h-5 rounded-full border border-gray-700 hover:scale-110 transition ${
                  highlightCol === c ? 'ring-2 ring-white ring-offset-1 ring-offset-[#141414]' : ''
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
            <label className="w-5 h-5 rounded-full border border-gray-700 bg-gradient-to-br from-amber-400 to-purple-500 cursor-pointer flex items-center justify-center hover:scale-110 transition">
              <input
                type="color"
                className="hidden"
                value={highlightCol}
                onChange={(e) => onChange({ highlightColor: e.target.value })}
              />
              <span className="text-[8px] text-white font-bold">+</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] text-gray-400">Base Text</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presetColors.slice(0, 5).map((c) => (
                <button
                  key={c}
                  onClick={() => onChange({ color: c })}
                  className={`w-5 h-5 rounded-full border border-gray-700 hover:scale-110 transition ${
                    style.color === c ? 'ring-2 ring-white ring-offset-1 ring-offset-[#141414]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] text-gray-400">Pill Backdrop</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() =>
                  onChange({
                    backgroundColor: 'rgba(10, 14, 22, 0.72)',
                    preset: 'classic-pill',
                  })
                }
                className={`flex-1 h-7 rounded-lg border text-[10px] font-medium transition ${
                  !isBorderless
                    ? 'bg-purple-500/15 border-purple-500 text-purple-300'
                    : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-400 hover:text-white'
                }`}
              >
                Dark Pill
              </button>
              <button
                onClick={() =>
                  onChange({
                    backgroundColor: 'transparent',
                    preset: style.preset === 'classic-pill' ? 'editorial-gold' : style.preset || 'editorial-gold',
                  })
                }
                className={`flex-1 h-7 rounded-lg border text-[10px] font-medium transition ${
                  isBorderless
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                    : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-400 hover:text-white'
                }`}
              >
                None
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Layout Section */}
      <div className="space-y-2.5">
        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Position</label>
        <div className="grid grid-cols-3 gap-2">
          {(['top', 'center', 'bottom'] as const).map((pos) => (
            <button
              key={pos}
              onClick={() => onChange({ position: pos })}
              className={`flex flex-col items-center justify-center py-2 rounded-lg border transition ${
                style.position === pos
                  ? 'bg-purple-500/10 border-purple-500/50 text-purple-400'
                  : 'bg-[#1a1a1a] border-[#2a2a2a] text-gray-500 hover:border-gray-600 hover:text-gray-300'
              }`}
            >
              {pos === 'top' && <ArrowUpToLine className="w-3.5 h-3.5 mb-0.5" />}
              {pos === 'center' && <ScanLine className="w-3.5 h-3.5 mb-0.5" />}
              {pos === 'bottom' && <ArrowDownToLine className="w-3.5 h-3.5 mb-0.5" />}
              <span className="text-[9px] font-medium capitalize">{pos}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live Preview Box */}
      <div className="relative w-full aspect-[21/9] bg-gradient-to-b from-[#1a2230] to-[#0b0e14] rounded-lg border border-[#2a2a2a] overflow-hidden flex items-center justify-center p-3">
        <div
          className={isBorderless ? '' : 'px-3 py-1.5 rounded-lg'}
          style={{
            backgroundColor: isBorderless ? 'transparent' : style.backgroundColor,
            opacity: style.opacity,
          }}
        >
          <p
            style={{
              color: style.color,
              fontSize: Math.max(13, style.fontSize / 2.6),
              fontFamily: style.fontFamily,
              fontWeight: style.fontWeight,
              textAlign: style.textAlign,
              textShadow: style.shadow !== false ? '0px 2px 6px rgba(0,0,0,0.9)' : undefined,
              margin: 0,
            }}
          >
            Assalamu alaikum <span style={{ color: highlightCol }}>bhaiyon,</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default CaptionStyleEditor;
