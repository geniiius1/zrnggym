import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardCopy,
  Dumbbell,
  LayoutDashboard,
  Search,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { PlayerSummary } from '../types';
import { formatQuestionsForSocialMedia } from '../utils/format';
import { PlayerAvatar } from './PlayerAvatar';
import { StatusBadge } from './StatusBadge';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onRegisterPlayer?: () => void;
}

interface QuickActionItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onRegisterPlayer,
}) => {
  const { gym, displayQuestions, lang, t, notify } = useAuth();
  const isKu = lang === 'ku';
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [players, setPlayers] = useState<PlayerSummary[]>(() => {
    const cached = api.getPeek<{ players: PlayerSummary[] }>('/api/players?');
    return cached?.players || [];
  });
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const id = setTimeout(() => inputRef.current?.focus(), 25);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    const url = trimmed ? `/api/players?q=${encodeURIComponent(trimmed)}` : '/api/players?';
    const peek = api.getPeek<{ players: PlayerSummary[] }>(url);
    if (peek) {
      setPlayers(peek.players.slice(0, 7));
    }

    let cancelled = false;
    const timer = setTimeout(
      async () => {
        setSearching(!peek);
        try {
          const res = await api.get<{ players: PlayerSummary[] }>(url);
          if (!cancelled) {
            setPlayers(res.players.slice(0, 7));
          }
        } catch {
          // ignore quick search fetch error
        } finally {
          if (!cancelled) setSearching(false);
        }
      },
      peek ? 0 : 140,
    );

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  const actions = useMemo<QuickActionItem[]>(() => {
    const base: QuickActionItem[] = [
      {
        id: 'act-copy-25',
        label: t.actions.copy25Qs,
        hint: isKu ? 'کۆپیکردنی ٢٥ پرسیار بۆ سۆشیال میدیا' : 'Copy 25 intake questions',
        icon: ClipboardCopy,
        onSelect: () => {
          void navigator.clipboard
            .writeText(formatQuestionsForSocialMedia(gym.gymName, displayQuestions, lang))
            .then(() => notify(isKu ? '٢٥ پرسیار کۆپی کران.' : 'Copied 25 questions.', 'success'))
            .catch(() => notify('Clipboard error', 'error'));
          onClose();
        },
      },
      ...(onRegisterPlayer
        ? [
            {
              id: 'act-new-player',
              label: t.actions.registerPlayer,
              hint: isKu ? 'تۆمارکردنی یاریزانی نوێ' : 'Add a new athlete',
              icon: UserPlus,
              onSelect: () => {
                onClose();
                onRegisterPlayer();
              },
            },
          ]
        : []),
      {
        id: 'nav-dashboard',
        label: t.nav.dashboard,
        hint: '/',
        icon: LayoutDashboard,
        onSelect: () => {
          onClose();
          navigate('/');
        },
      },
      {
        id: 'nav-players',
        label: t.nav.players,
        hint: '/players',
        icon: Users,
        onSelect: () => {
          onClose();
          navigate('/players');
        },
      },
      {
        id: 'nav-courses',
        label: t.nav.courses,
        hint: '/courses',
        icon: Dumbbell,
        onSelect: () => {
          onClose();
          navigate('/courses');
        },
      },
      {
        id: 'nav-food',
        label: t.nav.foodPlans,
        hint: '/food-plans',
        icon: Utensils,
        onSelect: () => {
          onClose();
          navigate('/food-plans');
        },
      },
      {
        id: 'nav-admins',
        label: t.nav.admins,
        hint: '/admins',
        icon: ShieldCheck,
        onSelect: () => {
          onClose();
          navigate('/admins');
        },
      },
      {
        id: 'nav-settings',
        label: t.nav.settings,
        hint: '/settings',
        icon: Settings,
        onSelect: () => {
          onClose();
          navigate('/settings');
        },
      },
    ];

    const q = query.trim().toLowerCase();
    if (!q) return base.slice(0, 5);
    return base.filter((a) => a.label.toLowerCase().includes(q) || a.hint.toLowerCase().includes(q));
  }, [displayQuestions, gym.gymName, isKu, lang, navigate, notify, onClose, onRegisterPlayer, query, t]);

  const combinedItems = useMemo(
    () => [
      ...players.map((p) => ({ kind: 'player' as const, player: p })),
      ...actions.map((a) => ({ kind: 'action' as const, action: a })),
    ],
    [players, actions],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [combinedItems.length]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (combinedItems.length > 0 ? (prev + 1) % combinedItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          combinedItems.length > 0 ? (prev - 1 + combinedItems.length) % combinedItems.length : 0,
        );
      } else if (e.key === 'Enter' && combinedItems[activeIndex]) {
        e.preventDefault();
        const item = combinedItems[activeIndex];
        if (item.kind === 'player') {
          onClose();
          navigate(`/players/${item.player.id}`);
        } else {
          item.action.onSelect();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, combinedItems, navigate, onClose, open]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-[#121615]/50 p-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-panel-in w-full max-w-xl overflow-hidden rounded-3xl border border-[#DCE1DA] bg-[#FCFCFB] shadow-[0_28px_70px_-15px_rgba(15,25,20,0.3)] dark:border-white/10 dark:bg-[#191F1D]">
        <div className="flex items-center gap-3 border-b border-[#EAECE8] px-4 py-3.5 dark:border-white/[0.07]">
          <Search className="h-4.5 w-4.5 shrink-0 text-teal-700 dark:text-teal-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isKu
                ? 'گەڕانی خێرا بۆ یاریزان، کۆد، یان لاپەڕە...'
                : 'Quick search players, codes, handles, or pages...'
            }
            className="w-full bg-transparent text-sm text-[#17201D] placeholder-[#8B9893] focus:outline-none dark:text-white dark:placeholder-[#6B7974]"
          />
          {searching && (
            <div className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-teal-700/20 border-t-teal-700" />
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#7D8A85] transition hover:bg-[#EEF1EC] hover:text-[#17201D] dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2.5">
          {players.length > 0 && (
            <div className="mb-2">
              <div className="px-3 py-1.5 text-[10px] font-bold tracking-wider text-[#7D8A85] uppercase">
                {isKu ? 'یاریزانەکان' : 'Players'}
              </div>
              <div className="space-y-0.5">
                {players.map((p, idx) => {
                  const selected = activeIndex === idx;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onMouseEnter={() => {
                        setActiveIndex(idx);
                        api.prefetch(`/api/players/${p.id}`);
                      }}
                      onClick={() => {
                        onClose();
                        navigate(`/players/${p.id}`);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-start transition ${
                        selected
                          ? 'bg-teal-50/90 ring-1 ring-teal-600/20 dark:bg-teal-950/50 dark:ring-teal-500/30'
                          : 'hover:bg-[#F3F5F2] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <PlayerAvatar
                          name={p.full_name}
                          playerId={p.id}
                          avatarFilename={p.avatar_filename}
                          photoId={p.latest_photo_id}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold text-[#17201D] dark:text-white">
                              {p.full_name}
                            </span>
                            <span className="font-mono-num text-[11px] font-semibold text-[#7D8A85]">
                              {p.player_code}
                            </span>
                          </div>
                          <div className="truncate text-[11px] text-[#6B7974] dark:text-[#8E9C97]">
                            {p.social_platform}
                            {p.social_handle ? (
                              <>
                                {' ('}
                                <span dir="ltr">{p.social_handle}</span>
                                {')'}
                              </>
                            ) : (
                              ''
                            )}{' '}
                            · {p.answered_count || 0}/25
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={p.status} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {actions.length > 0 && (
            <div>
              <div className="px-3 py-1.5 text-[10px] font-bold tracking-wider text-[#7D8A85] uppercase">
                {isKu ? 'کردار و پەڕەکان' : 'Quick Actions & Pages'}
              </div>
              <div className="space-y-0.5">
                {actions.map((act, idx) => {
                  const globalIdx = players.length + idx;
                  const selected = activeIndex === globalIdx;
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(globalIdx)}
                      onClick={act.onSelect}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-start transition ${
                        selected
                          ? 'bg-teal-50/90 ring-1 ring-teal-600/20 dark:bg-teal-950/50 dark:ring-teal-500/30'
                          : 'hover:bg-[#F3F5F2] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF1EC] text-teal-700 dark:bg-white/[0.07] dark:text-teal-300">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#17201D] dark:text-white">{act.label}</div>
                          <div className="text-[11px] text-[#7D8A85]">{act.hint}</div>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#8B9893] rtl:rotate-180" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {combinedItems.length === 0 && !searching && (
            <div className="p-8 text-center text-xs text-[#7D8A85]">
              {isKu ? 'هیچ ئەنجامێک نەدۆزرایەوە.' : 'No matching players or pages found.'}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#EAECE8] bg-[#F8FAF7] px-4 py-2 text-[10px] font-medium text-[#7D8A85] dark:border-white/[0.06] dark:bg-[#141918]">
          <span>{isKu ? '↑↓ هەڵبژاردن · Enter کردنەوە · Esc داخستن' : '↑↓ Navigate · Enter Open · Esc Close'}</span>
          <span className="font-mono-num" dir="ltr">
            Ctrl + K
          </span>
        </div>
      </div>
    </div>
  );
};

