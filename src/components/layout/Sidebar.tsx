import { FileText, Mic, Captions, Bot, Layers, Zap, Sparkles, Sliders } from 'lucide-react';

interface SidebarProps {
  activeTool: string;
  setActiveTool: (tool: string) => void;
  mobileLayout?: boolean;
}

export const Sidebar = ({ activeTool, setActiveTool, mobileLayout = false }: SidebarProps) => {
  const tools = [
    { id: 'upload', icon: Layers, label: 'Media' },
    { id: 'reel', icon: Sliders, label: 'Reel' },
    { id: 'captions', icon: Captions, label: 'Captions' },
    { id: 'script', icon: FileText, label: 'Script' },
    { id: 'voice', icon: Mic, label: 'Voice' },
    { id: 'smart-align', icon: Zap, label: 'Align' },
    { id: 'curator', icon: Sparkles, label: 'Curate' },
  ];

  if (mobileLayout) {
    return (
      <div className="w-full bg-[#0D0E13] border-t border-white/10 flex items-center gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar shrink-0">
        {tools.map((tool) => {
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              onClick={() => setActiveTool(tool.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold shrink-0 transition ${
                active
                  ? 'bg-amber-400/15 text-amber-300 border border-amber-400/35'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <tool.icon className="w-3.5 h-3.5" />
              <span>{tool.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="hidden md:flex w-[64px] bg-[#0D0E13] border-r border-white/[0.07] flex-col items-center py-5 gap-2.5 z-30 h-screen shrink-0">
      <div className="mb-3 text-amber-400">
        <Bot className="w-7 h-7" />
      </div>

      {tools.map((tool) => {
        const active = activeTool === tool.id;
        return (
          <button
            key={tool.id}
            onClick={() => setActiveTool(tool.id)}
            className={`flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-all relative ${
              active
                ? 'bg-white/[0.08] text-white'
                : 'text-gray-500 hover:bg-white/[0.04] hover:text-gray-300'
            }`}
          >
            <tool.icon className={`w-4 h-4 mb-0.5 ${active ? 'text-amber-400' : ''}`} />
            <span className="text-[9px] font-medium">{tool.label}</span>
            {active && (
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 bg-amber-400 rounded-r-full" />
            )}
          </button>
        );
      })}
    </div>
  );
};
