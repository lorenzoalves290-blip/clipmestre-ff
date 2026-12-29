import React, { useEffect, useState } from 'react';
import { Menu, Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { DashboardPage } from './pages/DashboardPage';
import { EditorPage } from './pages/EditorPage';
import { SeoPage } from './pages/SeoPage';
import { ThumbnailPage } from './pages/ThumbnailPage';
import { YouTubePage } from './pages/YouTubePage';
import { LibraryPage } from './pages/LibraryPage';
import { SettingsPage } from './pages/SettingsPage';
import { ModuleId } from './types';

function MainShell() {
  const { user, loading, refreshUser } = useAuth();
  const { notify } = useToast();
  const [active, setActive] = useState<ModuleId>('dashboard');
  const [openMobile, setOpenMobile] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const yt = params.get('youtube');
    if (yt === 'connected') {
      notify('Canal do YouTube conectado com sucesso!', 'success');
      setActive('youtube');
      refreshUser();
      window.history.replaceState({}, '', '/');
    } else if (yt === 'error') {
      notify('Falha ao conectar conta do Google/YouTube.', 'error');
      window.history.replaceState({}, '', '/');
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#06060b]">
        <Loader2 className="w-8 h-8 animate-spin text-[#00d4ff]" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen flex bg-[#06060b] text-zinc-100">
      <Sidebar
        active={active}
        onSelect={setActive}
        openMobile={openMobile}
        onCloseMobile={() => setOpenMobile(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#090910]">
          <button onClick={() => setOpenMobile(true)} className="p-2 rounded-lg bg-white/5 text-white">
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm tracking-tight">CLIPMESTRE AI</span>
          <div className="w-9" />
        </header>

        <main className="flex-1 p-5 sm:p-8 overflow-y-auto bg-[radial-gradient(ellipse_at_top_right,_rgba(124,58,237,0.12),_transparent_50%),radial-gradient(ellipse_at_bottom_left,_rgba(0,212,255,0.08),_transparent_45%)]">
          <div className="max-w-7xl mx-auto">
            {active === 'dashboard' && <DashboardPage onNavigate={setActive} />}
            {active === 'editor' && <EditorPage />}
            {active === 'seo' && <SeoPage />}
            {active === 'thumbnail' && <ThumbnailPage />}
            {active === 'youtube' && <YouTubePage />}
            {active === 'library' && <LibraryPage />}
            {active === 'settings' && <SettingsPage />}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <MainShell />
      </AuthProvider>
    </ToastProvider>
  );
}