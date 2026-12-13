import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  ClipboardCheck,
  ClipboardCopy,
  Dumbbell,
  Pin,
  UserPlus,
  Users,
  Utensils,
} from 'lucide-react';
import { api } from '../api/client';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { GoalBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { translateNoteCategory } from '../i18n/translations';
import type { PlayerSummary } from '../types';
import { formatDateShort, formatQuestionsForSocialMedia } from '../utils/format';

const PlayerFormModal = lazy(() =>
  import('../components/PlayerFormModal').then((m) => ({ default: m.PlayerFormModal })),
);

interface DashboardResponse {
  stats: {
    totalPlayers: number;
    activePlayers: number;
    pendingIntake: number;
    totalPhotos: number;
    courseTemplatesCount: number;
    foodTemplatesCount: number;
    adminsCount: number;
  };
  recentPlayers: PlayerSummary[];
  needsAttention: PlayerSummary[];
  recentNotes: Array<{
    id: number;
    player_id: number;
    category: string;
    title: string;
    content: string;
    is_pinned: number;
    created_at: string;
    player_name: string;
    player_code: string;
    author_name: string | null;
  }>;
}

export const DashboardPage: React.FC = () => {
  const { gym, displayQuestions, lang, t, notify } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardResponse | null>(() => api.getPeek<DashboardResponse>('/api/dashboard'));
  const [loading, setLoading] = useState<boolean>(() => !api.getPeek('/api/dashboard'));
  const [listMode, setListMode] = useState<'needs' | 'recent'>('needs');
  const [newPlayerOpen, setNewPlayerOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get<DashboardResponse>('/api/dashboard');
      setData(res);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleCopyQuestions = async () => {
    try {
      await navigator.clipboard.writeText(formatQuestionsForSocialMedia(gym.gymName, displayQuestions, lang));
      notify(lang === 'ku' ? '٢٥ پرسیار کۆپی کران.' : 'Copied 25 questions.', 'success');
    } catch {
      notify('Could not copy automatically.', 'error');
    }
  };

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="h-10 w-56 animate-pulse rounded-2xl bg-[#E5E8E2] dark:bg-white/10" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-[#E5E8E2] dark:bg-white/10" />
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: t.dashboard.totalPlayers,
      value: data.stats.totalPlayers,
      sub: `${data.stats.activePlayers} ${t.dashboard.activeSub}`,
      icon: Users,
      color: 'text-teal-700 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-300',
      to: '/players',
    },
    {
      label: t.dashboard.pendingIntake,
      value: data.stats.pendingIntake,
      sub: t.dashboard.pendingSub,
      icon: AlertCircle,
      color: 'text-amber-700 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-300',
      to: '/players',
    },
    {
      label: t.dashboard.bodyPhotos,
      value: data.stats.totalPhotos,
      sub: t.dashboard.photosSub,
      icon: Camera,
      color: 'text-sky-700 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-300',
      to: '/players',
    },
    {
      label: t.dashboard.templatesAdmins,
      value: `${data.stats.courseTemplatesCount} · ${data.stats.foodTemplatesCount}`,
      sub: `${data.stats.adminsCount} ${t.dashboard.activeCoachesSub}`,
      icon: Dumbbell,
      color: 'text-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-300',
      to: '/courses',
    },
  ];

  const displayedPlayers = listMode === 'needs' ? data.needsAttention : data.recentPlayers;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
            {t.dashboard.title}
          </h1>
          <p className="mt-0.5 text-sm text-[#6B7974] dark:text-[#8E9C97]">{t.dashboard.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" onClick={handleCopyQuestions} className="btn-secondary">
            <ClipboardCopy className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            {t.actions.copy25Short}
          </button>
          <button type="button" onClick={() => setNewPlayerOpen(true)} className="btn-primary">
            <UserPlus className="h-4 w-4" />
            {t.actions.registerPlayer}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="calm-card p-5 transition-all hover:-translate-y-0.5 hover:border-teal-600/35 hover:shadow-md dark:hover:border-teal-500/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#6B7974] dark:text-[#8E9C97]">{card.label}</div>
                  <div className="font-mono-num mt-2 text-2xl font-extrabold text-[#17201D] dark:text-white">
                    {card.value}
                  </div>
                  <div className="mt-1 text-xs text-[#7D8A85]">{card.sub}</div>
                </div>
                <div className={`rounded-2xl p-2.5 ${card.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Simplified 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Players List Panel */}
        <div className="calm-card overflow-hidden xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECE8] px-6 py-4 dark:border-white/[0.06]">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-bold text-[#17201D] dark:text-white">{t.dashboard.queueTitle}</h2>
              <div className="inline-flex rounded-xl border border-[#DCE1DA] bg-[#F5F7F4] p-0.5 dark:border-white/10 dark:bg-[#141918]">
                <button
                  type="button"
                  onClick={() => setListMode('needs')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                    listMode === 'needs'
                      ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                      : 'text-[#6B7974]'
                  }`}
                >
                  {t.dashboard.needsPlanTab} ({data.needsAttention.length})
                </button>
                <button
                  type="button"
                  onClick={() => setListMode('recent')}
                  className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                    listMode === 'recent'
                      ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                      : 'text-[#6B7974]'
                  }`}
                >
                  {t.dashboard.recentTab}
                </button>
              </div>
            </div>

            <Link to="/players" className="text-xs font-bold text-teal-700 hover:text-teal-600 dark:text-teal-400">
              {t.dashboard.viewAllPlayers}
            </Link>
          </div>

          {displayedPlayers.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B7974]">{t.dashboard.allCaughtUp}</div>
          ) : (
            <div className="divide-y divide-[#EEF1EC] dark:divide-white/[0.05]">
              {displayedPlayers.map((p) => {
                const answered = p.answered_count || 0;
                const pct = Math.min(100, Math.round((answered / 25) * 100));
                return (
                  <Link
                    key={p.id}
                    to={`/players/${p.id}`}
                    onMouseEnter={() => api.prefetch(`/api/players/${p.id}`)}
                    className="flex flex-col justify-between gap-3 px-6 py-3.5 transition hover:bg-[#F5F7F4] sm:flex-row sm:items-center dark:hover:bg-white/[0.03]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <PlayerAvatar
                        name={p.full_name}
                        playerId={p.id}
                        avatarFilename={p.avatar_filename}
                        photoId={p.latest_photo_id}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-[#7D8A85]">{p.player_code}</span>
                          <span className="truncate font-bold text-[#1C2522] dark:text-white">{p.full_name}</span>
                          <StatusBadge status={p.status} />
                          <GoalBadge goal={p.goal} />
                        </div>
                        <div className="mt-1 text-xs text-[#6B7974] dark:text-[#8E9C97]">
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
                          · {formatDateShort(p.joined_at, lang)}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                      <div className="flex items-center gap-2 rounded-xl bg-[#F3F5F2] px-2.5 py-1 text-[#394540] dark:bg-white/10 dark:text-[#D9E2DF]">
                        <ClipboardCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                        <span className="font-mono-num">{answered}/25</span>
                        <span className="hidden h-1.5 w-10 overflow-hidden rounded-full bg-[#DCE1DA] sm:inline-block dark:bg-white/10">
                          <span className="block h-full rounded-full bg-teal-600" style={{ width: `${pct}%` }} />
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 ${
                          p.has_course
                            ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        <Dumbbell className="h-3.5 w-3.5" />
                        {p.has_course ? t.dashboard.courseOk : t.dashboard.noCourse}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 ${
                          p.has_food_plan
                            ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        <Utensils className="h-3.5 w-3.5" />
                        {p.has_food_plan ? t.dashboard.foodOk : t.dashboard.noFood}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Latest Notes */}
        <div className="calm-card p-6">
          <h2 className="mb-4 text-base font-bold text-[#17201D] dark:text-white">{t.dashboard.latestNotesTitle}</h2>
          {data.recentNotes.length === 0 ? (
            <p className="text-xs text-[#6B7974]">{t.dashboard.noNotesYet}</p>
          ) : (
            <div className="space-y-3">
              {data.recentNotes.map((note) => (
                <Link
                  key={note.id}
                  to={`/players/${note.player_id}`}
                  onMouseEnter={() => api.prefetch(`/api/players/${note.player_id}`)}
                  className="calm-surface block p-3.5 transition hover:border-teal-600/35 dark:hover:border-teal-500/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-teal-700 dark:text-teal-400">{note.player_name}</span>
                    <div className="flex items-center gap-1.5">
                      {note.is_pinned ? <Pin className="h-3 w-3 text-amber-600" /> : null}
                      <span className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5C6964] dark:bg-white/10 dark:text-[#A3B1AC]">
                        {translateNoteCategory(note.category, lang)}
                      </span>
                    </div>
                  </div>
                  {note.title && (
                    <div className="mt-1.5 text-xs font-bold text-[#1C2522] dark:text-white">
                      <span dir="auto">{note.title}</span>
                    </div>
                  )}
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#55635E] dark:text-[#9AA8A3]">
                    <span dir="auto">{note.content}</span>
                  </p>
                  <div className="mt-2 text-[10px] text-[#8B9893]">
                    {note.author_name || (lang === 'ku' ? 'ڕاهێنەر' : 'Coach')} · {formatDateShort(note.created_at, lang)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {newPlayerOpen && (
        <Suspense fallback={null}>
          <PlayerFormModal
            open={newPlayerOpen}
            onClose={() => setNewPlayerOpen(false)}
            onSaved={(p) => navigate(`/players/${p.id}`)}
          />
        </Suspense>
      )}
    </div>
  );
};
