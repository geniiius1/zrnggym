import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ClipboardCopy,
  Dumbbell,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatQuestionsForSocialMedia } from '../utils/format';
import { StaffAvatar } from './PlayerAvatar';

const CommandPaletteModal = lazy(() =>
  import('./CommandPaletteModal').then((m) => ({ default: m.CommandPaletteModal })),
);
const PlayerFormModal = lazy(() =>
  import('./PlayerFormModal').then((m) => ({ default: m.PlayerFormModal })),
);

function prefetchRouteData(path: string): void {
  if (path === '/') api.prefetch('/api/dashboard');
  else if (path === '/players') api.prefetch('/api/players?');
  else if (path === '/courses') {
    api.prefetch('/api/courses/templates');
    api.prefetch('/api/courses/exercises');
  } else if (path === '/food-plans') {
    api.prefetch('/api/food-plans/templates');
    api.prefetch('/api/food-plans/foods');
  } else if (path === '/admins') api.prefetch('/api/admins');
  else if (path === '/settings') api.prefetch('/api/settings');
}

interface SidebarNavProps {
  onNavigate?: () => void;
  onCopy25: () => void;
}

const SidebarNav: React.FC<SidebarNavProps> = ({ onNavigate, onCopy25 }) => {
  const { admin, gym, t, logout } = useAuth();

  const navItems = [
    { to: '/', label: t.nav.dashboard, icon: LayoutDashboard, end: true },
    { to: '/players', label: t.nav.players, icon: Users },
    { to: '/courses', label: t.nav.courses, icon: Dumbbell },
    { to: '/food-plans', label: t.nav.foodPlans, icon: Utensils },
    { to: '/admins', label: t.nav.admins, icon: ShieldCheck },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ];

  return (
    <div className="flex h-full flex-col justify-between border-e border-[#DBE1D9] bg-[#E5EAE4] text-[#283430] dark:border-white/[0.06] dark:bg-[#151B19] dark:text-[#D9E2DF]">
      <div>
        <Link to="/" onClick={onNavigate} className="flex items-center gap-3 px-5 py-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-teal-50 shadow-xs dark:bg-teal-600">
            <Dumbbell className="h-5 w-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-extrabold tracking-tight text-[#17201D] dark:text-white">
              {gym.gymName}
            </div>
            <div className="truncate text-[11px] font-medium text-[#6B7974] dark:text-[#8E9C97]">
              {t.appSubtitle}
            </div>
          </div>
        </Link>

        <nav className="space-y-1 px-3 py-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                onMouseEnter={() => prefetchRouteData(item.to)}
                onFocus={() => prefetchRouteData(item.to)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-white text-teal-800 shadow-[0_2px_8px_-2px_rgba(20,30,25,0.08)] ring-1 ring-[#E2E6E0] dark:bg-[#232B28] dark:text-teal-300 dark:ring-white/10'
                      : 'text-[#55635E] hover:bg-white/60 hover:text-[#1C2522] dark:text-[#96A49F] dark:hover:bg-white/[0.05] dark:hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5 border-t border-[#DFE3DC] p-3.5 dark:border-white/[0.06]">
        <button
          type="button"
          onClick={onCopy25}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#D8DFD6] bg-white px-3 py-2 text-xs font-semibold text-teal-800 shadow-2xs transition hover:bg-teal-50/60 dark:border-white/10 dark:bg-[#1F2624] dark:text-teal-300 dark:hover:bg-[#27302D]"
        >
          <ClipboardCopy className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t.actions.copy25Qs}</span>
        </button>

        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFE3DC] bg-white/80 p-3 dark:border-white/[0.06] dark:bg-[#1E2523]">
          <div className="flex min-w-0 items-center gap-2.5">
            {admin && (
              <StaffAvatar
                adminId={admin.id}
                name={admin.full_name}
                avatarFilename={admin.avatar_filename}
                size="sm"
              />
            )}
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-[#1C2522] dark:text-white">{admin?.full_name}</div>
              <div className="truncate text-[11px] text-[#6B7974] dark:text-[#8E9C97]">
                {admin?.role === 'owner' ? t.roles.owner : t.roles.admin} · <span dir="ltr">@{admin?.username}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            title={t.actions.signOut}
            className="cursor-pointer rounded-xl p-1.5 text-[#6B7974] transition hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const Layout: React.FC = () => {
  const { gym, demoMode, displayQuestions, lang, setLang, t, darkMode, toggleDarkMode, notify } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [quickRegisterOpen, setQuickRegisterOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCopy25Questions = async () => {
    try {
      const text = formatQuestionsForSocialMedia(gym.gymName, displayQuestions, lang);
      await navigator.clipboard.writeText(text);
      notify(lang === 'ku' ? 'هەموو ٢٥ پرسیارەکە کۆپی کران.' : 'Copied 25 questions to clipboard.', 'success');
    } catch {
      notify('Could not access clipboard.', 'error');
    }
  };

  return (
    <div className="flex min-h-screen bg-[#EEF1EC] dark:bg-[#121715]">
      <aside className="no-print hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarNav onCopy25={() => void handleCopy25Questions()} />
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-[#111514]/50 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-68">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute end-3 top-5 rounded-xl p-1.5 text-[#55635E] hover:bg-white/60 dark:text-[#96A49F]"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarNav
              onNavigate={() => setMobileMenuOpen(false)}
              onCopy25={() => void handleCopy25Questions()}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {demoMode && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/60 dark:text-amber-200 lg:px-8">
            <span>{t.demoBanner}</span>
            <Link to="/settings" className="underline underline-offset-2 hover:opacity-80">
              {t.demoResetLink}
            </Link>
          </div>
        )}

        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#DDE3DB] bg-[#EEF1EC]/85 px-4 py-3 backdrop-blur-md dark:border-white/[0.06] dark:bg-[#121715]/85 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-[#4D5A55] hover:bg-white dark:text-[#A3B1AC] dark:hover:bg-white/10 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE1DA] bg-white/90 px-3 py-1.5 text-xs text-[#6B7974] shadow-2xs transition hover:border-teal-600/40 hover:text-[#17201D] dark:border-white/10 dark:bg-[#191F1D] dark:text-[#8E9C97] dark:hover:border-teal-500/40 dark:hover:text-white"
            >
              <Search className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <span className="hidden truncate sm:inline">
                {lang === 'ku' ? 'گەڕانی خێرا...' : 'Quick search players...'}
              </span>
              <kbd
                dir="ltr"
                className="font-mono-num hidden rounded-md border border-[#E2E6E0] bg-[#F5F7F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#5C6964] md:inline-block dark:border-white/10 dark:bg-white/[0.05] dark:text-[#96A49F]"
              >
                Ctrl K
              </kbd>
            </button>

            <div className="hidden truncate text-xs font-medium text-[#7D8A85] xl:block">
              {t.localDbLabel}
              {gym.gymSocial ? (
                <span className="ms-2">
                  · <span dir="ltr">{gym.gymSocial}</span>
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-[#D8DFD6] bg-white p-0.5 shadow-2xs dark:border-white/10 dark:bg-[#191F1D]">
              <Languages className="ms-2 me-1 h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  lang === 'en'
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-[#5C6964] hover:text-[#1C2522] dark:text-[#8E9C97] dark:hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('ku')}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  lang === 'ku'
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'text-[#5C6964] hover:text-[#1C2522] dark:text-[#8E9C97] dark:hover:text-white'
                }`}
              >
                KU
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleCopy25Questions()}
              className="btn-secondary btn-sm hidden sm:inline-flex"
            >
              <ClipboardCopy className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              {t.actions.copy25Short}
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              className="cursor-pointer rounded-xl border border-[#D8DFD6] bg-white p-2 text-[#5C6964] shadow-2xs transition hover:bg-[#F3F6F2] dark:border-white/10 dark:bg-[#191F1D] dark:text-[#A3B1AC] dark:hover:bg-white/10"
              title={darkMode ? 'Light Mode' : 'Dark Mode'}
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="animate-panel-in flex-1 p-5 lg:p-8">
          <Outlet />
        </main>
      </div>

      {paletteOpen && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            onRegisterPlayer={() => setQuickRegisterOpen(true)}
          />
        </Suspense>
      )}

      {quickRegisterOpen && (
        <Suspense fallback={null}>
          <PlayerFormModal
            open={quickRegisterOpen}
            onClose={() => setQuickRegisterOpen(false)}
            onSaved={(p) => navigate(`/players/${p.id}`)}
          />
        </Suspense>
      )}
    </div>
  );
};
