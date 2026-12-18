'use client';

import React, { useState, useEffect } from 'react';
import {
  Video,
  Search,
  Plus,
  LayoutTemplate,
  Home,
  Play,
  Trash2,
  Edit2,
  Sparkles,
  Flame,
  ArrowRight,
  Film,
  Menu,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { UserButton, SignInButton, SignUpButton, useUser } from '@clerk/nextjs';
import { CuratorModal } from '@/components/modals/CuratorModal';
import { EditorialReelModal } from '@/components/modals/EditorialReelModal';

interface Project {
  id: string;
  name: string;
  thumbnail: string;
  lastEdited: Date;
  duration: number;
}

const Dashboard = () => {
  const router = useRouter();
  const { isSignedIn } = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingProject, setEditingProject] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [showCuratorModal, setShowCuratorModal] = useState(false);
  const [showEditorialModal, setShowEditorialModal] = useState(false);
  const [activeNav, setActiveNav] = useState<'home' | 'templates'>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setNowMs(Date.now());
    const savedProjects = localStorage.getItem('aura-projects');
    if (savedProjects) {
      try {
        const parsed = JSON.parse(savedProjects);
        setProjects(
          parsed.map((p: Project) => ({
            ...p,
            lastEdited: new Date(p.lastEdited),
          }))
        );
      } catch {
        // ignore corrupt cache
      }
    }
    setIsLoaded(true);
  }, []);

  const handleCreateNew = () => {
    const newProject: Project = {
      id: Math.random().toString(36).substring(2, 9),
      name: `Untitled Project ${projects.length + 1}`,
      thumbnail: '',
      lastEdited: new Date(),
      duration: 0,
    };
    const updatedProjects = [newProject, ...projects];
    setProjects(updatedProjects);
    localStorage.setItem('aura-projects', JSON.stringify(updatedProjects));
    router.push(`/project/${newProject.id}`);
  };

  const handleDeleteProject = (projectId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Delete this project?')) {
      const updatedProjects = projects.filter((p) => p.id !== projectId);
      setProjects(updatedProjects);
      localStorage.setItem('aura-projects', JSON.stringify(updatedProjects));
      localStorage.removeItem(`aura-project-${projectId}`);
    }
  };

  const handleRenameProject = (projectId: string, newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) {
      setEditingProject(null);
      return;
    }
    const updatedProjects = projects.map((p) => (p.id === projectId ? { ...p, name: trimmed } : p));
    setProjects(updatedProjects);
    localStorage.setItem('aura-projects', JSON.stringify(updatedProjects));
    setEditingProject(null);
  };

  const formatDate = (date: Date) => {
    if (!nowMs) return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const diff = nowMs - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  if (!isLoaded) {
    return (
      <div className="flex h-screen bg-[#0B0C10] text-white items-center justify-center">
        <div className="w-9 h-9 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#0B0C10] text-white font-sans pb-20 md:pb-0">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 border-r border-white/[0.07] bg-[#0D0E13] flex-col p-4 shrink-0 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 mb-8 px-2.5 pt-1">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center text-black shadow-md shadow-amber-500/20">
            <Video className="w-4 h-4" />
          </div>
          <span className="font-extrabold text-base tracking-wide text-white">VISIOSCRIPT</span>
        </div>

        <nav className="space-y-1 flex-1">
          <SidebarItem
            icon={Home}
            label="Dashboard"
            active={activeNav === 'home'}
            onClick={() => setActiveNav('home')}
          />
          <SidebarItem
            icon={LayoutTemplate}
            label="Templates"
            active={activeNav === 'templates'}
            onClick={() => setActiveNav('templates')}
          />
        </nav>

        <button
          onClick={() => setShowEditorialModal(true)}
          className="w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-lg shadow-amber-500/15"
        >
          <Sparkles className="w-3.5 h-3.5" />
          New Reel
        </button>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden bg-black/70 backdrop-blur-sm flex">
          <div className="w-64 bg-[#0D0E13] border-r border-white/10 p-5 flex flex-col">
            <div className="flex items-center justify-between mb-8">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-400 flex items-center justify-center text-black">
                  <Video className="w-4 h-4" />
                </div>
                <span className="font-extrabold text-sm tracking-wide">VISIOSCRIPT</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="space-y-1.5 flex-1">
              <SidebarItem
                icon={Home}
                label="Dashboard"
                active={activeNav === 'home'}
                onClick={() => {
                  setActiveNav('home');
                  setMobileMenuOpen(false);
                }}
              />
              <SidebarItem
                icon={LayoutTemplate}
                label="Templates"
                active={activeNav === 'templates'}
                onClick={() => {
                  setActiveNav('templates');
                  setMobileMenuOpen(false);
                }}
              />
            </nav>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 border-b border-white/[0.07] flex items-center justify-between gap-3 px-4 sm:px-8 sticky top-0 bg-[#0B0C10]/85 backdrop-blur-md z-20">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 rounded-lg bg-white/5 text-gray-300 hover:text-white shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects..."
                className="w-full bg-[#14161D] border border-white/10 rounded-full pl-10 pr-4 py-2 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-amber-400/70 transition"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isSignedIn ? (
              <UserButton
                appearance={{
                  elements: {
                    avatarBox: 'w-8 h-8 rounded-full border border-amber-400/40',
                    userButtonPopoverCard: 'bg-[#14161D] border border-white/10',
                    userButtonPopoverFooter: 'hidden',
                  },
                }}
              />
            ) : (
              <>
                <SignInButton mode="modal">
                  <button className="text-xs sm:text-sm text-gray-300 hover:text-white font-medium px-2 py-1.5">
                    Sign In
                  </button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button className="bg-white text-black px-3.5 py-1.5 rounded-full text-xs font-bold hover:bg-gray-200 transition">
                    Get Started
                  </button>
                </SignUpButton>
              </>
            )}
          </div>
        </header>

        {/* Main Content */}
        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-8">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {activeNav === 'templates' ? 'Templates' : 'Studio'}
              </h1>
              <p className="text-xs sm:text-sm text-gray-400 mt-1">
                Pick a template to start fast, or open a blank timeline.
              </p>
            </div>

            <button
              onClick={handleCreateNew}
              className="flex items-center justify-center gap-2 bg-[#161821] hover:bg-[#1E212D] border border-white/10 text-white font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition shrink-0"
            >
              <Plus className="w-4 h-4 text-gray-400" />
              Blank Project
            </button>
          </div>

          {/* Templates Section */}
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">
              Templates
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
              {/* Featured Template 1: Editorial Reel Studio */}
              <div className="lg:col-span-3 rounded-2xl bg-gradient-to-br from-[#171612] via-[#131620] to-[#101219] border border-amber-500/35 hover:border-amber-400/80 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 transition shadow-xl">
                <div className="space-y-2.5 max-w-2xl">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-400 flex items-center justify-center text-black shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg sm:text-xl font-extrabold text-white">
                          Editorial Reel Studio
                        </h3>
                        <span className="text-[10px] bg-amber-400/15 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full font-bold uppercase">
                          9:16 Reels
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-gray-400 mt-0.5">
                        Upload video, voiceover &amp; BGM with dynamic Day/Masjid overlays, AI vision, and gold word captions.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="text-[11px] text-gray-300 bg-white/[0.04] border border-white/10 px-2.5 py-1 rounded-lg">
                      Video + VO + Low BGM
                    </span>
                    <span className="text-[11px] text-gray-300 bg-white/[0.04] border border-white/10 px-2.5 py-1 rounded-lg">
                      Auto Hinglish / English Captions
                    </span>
                    <span className="text-[11px] text-gray-300 bg-white/[0.04] border border-white/10 px-2.5 py-1 rounded-lg">
                      Outro Quote Card
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setShowEditorialModal(true)}
                  className="w-full md:w-auto flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm px-5 py-3 rounded-xl transition shrink-0 shadow-lg shadow-amber-500/15"
                >
                  Create Reel
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Template 2: Top 5 AI Ranking */}
              <div className="lg:col-span-2 rounded-2xl bg-[#13151C] border border-white/10 hover:border-purple-500/50 p-5 flex flex-col justify-between gap-4 transition">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                    <Flame className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white">Top 5 Countdown</h3>
                      <span className="text-[10px] text-purple-300 bg-purple-500/15 px-2 py-0.5 rounded-full font-semibold">
                        Multi-Clip
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                      Curate clips from Reels/Shorts, trim peak moments with AI, and add animated rank badges.
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => setShowCuratorModal(true)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
                  >
                    Open Curator <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Template 3: Faceless Story */}
              <div className="rounded-2xl bg-[#13151C] border border-white/10 hover:border-blue-500/50 p-5 flex flex-col justify-between gap-4 transition">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 shrink-0">
                    <Film className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Quick Blank Edit</h3>
                    <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                      Import a single video, generate AI voiceover, and customize captions directly.
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleCreateNew}
                  className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs font-bold transition"
                >
                  Open Editor
                </button>
              </div>
            </div>
          </section>

          {/* Recent Projects */}
          {activeNav === 'home' && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-gray-400">
                  Recent Projects
                </h2>
                {filteredProjects.length > 0 && (
                  <span className="text-xs text-gray-500">{filteredProjects.length} total</span>
                )}
              </div>

              {filteredProjects.length === 0 ? (
                <div className="text-center py-12 rounded-2xl border border-dashed border-white/10 text-gray-500">
                  <Video className="w-9 h-9 mx-auto mb-2.5 opacity-30" />
                  <p className="text-sm">
                    {searchQuery ? 'No matching projects found.' : 'No projects yet. Start with Editorial Reel Studio above.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {filteredProjects.map((project) => (
                    <div
                      key={project.id}
                      onClick={() => router.push(`/project/${project.id}`)}
                      className="group cursor-pointer rounded-xl bg-[#13151C] border border-white/[0.07] hover:border-amber-400/50 overflow-hidden transition"
                    >
                      <div className="aspect-video bg-[#0B0C10] relative overflow-hidden">
                        {project.thumbnail ? (
                          <img src={project.thumbnail} alt={project.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-amber-500/10 to-purple-500/10">
                            <Video className="w-7 h-7 text-gray-600" />
                          </div>
                        )}
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40 transition">
                          <div className="w-9 h-9 bg-white rounded-full flex items-center justify-center shadow">
                            <Play className="w-4 h-4 text-black ml-0.5" />
                          </div>
                        </div>
                        {project.duration > 0 && (
                          <span className="absolute bottom-2 right-2 bg-black/75 px-2 py-0.5 rounded text-[10px] font-mono text-gray-200">
                            {Math.floor(project.duration / 60)}:{Math.floor(project.duration % 60).toString().padStart(2, '0')}
                          </span>
                        )}
                      </div>

                      <div className="p-3 flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {editingProject === project.id ? (
                            <input
                              type="text"
                              defaultValue={project.name}
                              autoFocus
                              onClick={(e) => e.stopPropagation()}
                              onBlur={(e) => handleRenameProject(project.id, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameProject(project.id, e.currentTarget.value);
                                if (e.key === 'Escape') setEditingProject(null);
                              }}
                              className="w-full bg-[#0B0C10] text-xs text-white px-2 py-1 rounded border border-amber-400 outline-none"
                            />
                          ) : (
                            <>
                              <h3 className="font-semibold text-xs sm:text-sm text-gray-100 truncate">
                                {project.name}
                              </h3>
                              <p className="text-[11px] text-gray-500 mt-0.5">
                                {formatDate(project.lastEdited)}
                              </p>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingProject(project.id);
                            }}
                            className="p-1.5 text-gray-500 hover:text-white rounded-lg hover:bg-white/5"
                            aria-label="Rename project"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => handleDeleteProject(project.id, e)}
                            className="p-1.5 text-gray-500 hover:text-red-400 rounded-lg hover:bg-white/5"
                            aria-label="Delete project"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 inset-x-0 md:hidden bg-[#0D0E13]/95 backdrop-blur-md border-t border-white/10 px-4 py-2 flex items-center justify-around z-30">
        <button
          onClick={() => setActiveNav('home')}
          className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-lg text-[11px] font-semibold ${
            activeNav === 'home' ? 'text-amber-400' : 'text-gray-400'
          }`}
        >
          <Home className="w-4 h-4" />
          Home
        </button>
        <button
          onClick={() => setShowEditorialModal(true)}
          className="flex items-center gap-1.5 bg-amber-400 text-black font-bold text-xs px-4 py-2 rounded-full shadow-lg"
        >
          <Plus className="w-4 h-4" />
          New Reel
        </button>
        <button
          onClick={() => setActiveNav('templates')}
          className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-lg text-[11px] font-semibold ${
            activeNav === 'templates' ? 'text-amber-400' : 'text-gray-400'
          }`}
        >
          <LayoutTemplate className="w-4 h-4" />
          Templates
        </button>
      </nav>

      <CuratorModal isOpen={showCuratorModal} onClose={() => setShowCuratorModal(false)} />
      <EditorialReelModal isOpen={showEditorialModal} onClose={() => setShowEditorialModal(false)} />
    </div>
  );
};

function SidebarItem({
  icon: Icon,
  label,
  active = false,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
        active
          ? 'bg-amber-400/10 text-amber-300 border border-amber-400/20'
          : 'text-gray-400 hover:text-white hover:bg-white/[0.04]'
      }`}
    >
      <Icon className={`w-4 h-4 ${active ? 'text-amber-400' : 'text-gray-500'}`} />
      {label}
    </button>
  );
}

export default Dashboard;
