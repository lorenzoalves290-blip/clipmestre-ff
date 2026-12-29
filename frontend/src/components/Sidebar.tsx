import React from 'react';
import {
  LayoutDashboard,
  Scissors,
  SearchCheck,
  Image as ImageIcon,
  Youtube,
  FolderKanban,
  Settings,
  Sparkles,
  LogOut,
  X,
} from 'lucide-react';
import { ModuleId } from '../types';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  active: ModuleId;
  onSelect: (id: ModuleId) => void;
  openMobile: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: ModuleId; label: string; icon: React.ComponentType<any>; badge?: string }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'editor', label: 'Editor IA', icon: Scissors, badge: 'FFmpeg' },
  { id: 'seo', label: 'SEO IA', icon: SearchCheck },
  { id: 'thumbnail', label: 'Thumbnail IA', icon: ImageIcon },
  { id: 'youtube', label: 'YouTube', icon: Youtube },
  { id: 'library', label: 'Biblioteca', icon: FolderKanban },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export function Sidebar({ active, onSelect, openMobile, onCloseMobile }: SidebarProps) {
  const { user, logout } = useAuth();

  return (
    <>
      {openMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden"
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-68 bg-[#090910] border-r border-white/10 flex flex-col transition-transform duration-300 ${
          openMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#7c3aed] to-[#00d4ff] flex items-center justify-center shadow-lg shadow-violet-500/30">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-white block leading-none">CLIPMESTRE AI</span>
              <span className="text-[11px] text-cyan-400 font-medium">Creator SaaS Studio</span>
            </div>
          </div>
          <button onClick={onCloseMobile} className="lg:hidden text-zinc-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#7c3aed]/25 to-[#00d4ff]/15 text-white border border-violet-500/40 shadow-lg shadow-violet-900/20'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4.5 h-4.5 ${isActive ? 'text-[#00d4ff]' : ''}`} />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="bg-[#131322] rounded-xl p-3 border border-white/5">
            <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
            <p className="text-[11px] text-zinc-400 truncate">{user?.email}</p>
            <div className="mt-2 flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  user?.youtubeConnected ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
                }`}
              />
              <span className="text-[11px] text-zinc-300">
                {user?.youtubeConnected ? 'YouTube Conectado' : 'YouTube Desconectado'}
              </span>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition"
          >
            <LogOut className="w-4 h-4" /> Sair da conta
          </button>
        </div>
      </aside>
    </>
  );
}