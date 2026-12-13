import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  ClipboardCheck,
  Dumbbell,
  FileDown,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { GoalBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import type { PlayerSummary } from '../types';
import { calcBmi, formatDateShort } from '../utils/format';

const PlayerFormModal = lazy(() =>
  import('../components/PlayerFormModal').then((m) => ({ default: m.PlayerFormModal })),
);
const PlayerPdfModal = lazy(() =>
  import('../components/PlayerPdfModal').then((m) => ({ default: m.PlayerPdfModal })),
);

export const PlayersPage: React.FC = () => {
  const { t, lang, notify } = useAuth();
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [players, setPlayers] = useState<PlayerSummary[]>(() => {
    const peek = api.getPeek<{ players: PlayerSummary[] }>('/api/players?');
    return peek?.players || [];
  });
  const [loading, setLoading] = useState<boolean>(() => !api.getPeek('/api/players?'));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [goalFilter, setGoalFilter] = useState('All');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [createOpen, setCreateOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'All' || goalFilter !== 'All';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('All');
    setGoalFilter('All');
  };

  const loadPlayers = useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (goalFilter !== 'All') params.set('goal', goalFilter);
    const url = `/api/players?${params.toString()}`;
    const peek = api.getPeek<{ players: PlayerSummary[] }>(url);
    if (peek) {
      setPlayers(peek.players);
      setLoading(false);
    } else {
      setLoading(true);
    }

    try {
      const res = await api.get<{ players: PlayerSummary[] }>(url);
      setPlayers(res.players);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, goalFilter, notify]);

  useEffect(() => {
    const hasFilter = Boolean(search.trim());
    const timer = setTimeout(() => {
      void loadPlayers();
    }, hasFilter ? 140 : 0);
    return () => clearTimeout(timer);
  }, [loadPlayers, search]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
              {t.players.title}
            </h1>
            <span className="font-mono-num rounded-full bg-[#EAECE8] px-2.5 py-0.5 text-xs font-bold text-[#47544F] dark:bg-white/10 dark:text-[#C4D0CC]">
              {players.length}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-[#6B7974] dark:text-[#8E9C97]">{t.players.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {players.length > 0 && (
            <button type="button" onClick={() => setPdfOpen(true)} className="btn-secondary">
              <FileDown className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              {t.actions.exportPlayersPdf}
            </button>
          )}
          <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
            <UserPlus className="h-4 w-4" />
            {t.actions.registerPlayer}
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="calm-card flex flex-col gap-3 p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B9893]" />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.players.searchPlaceholder}
            className="calm-input ps-10 pe-10"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#7D8A85] hover:bg-[#E7EBE5] hover:text-[#17201D] dark:hover:bg-white/10"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span className="font-mono-num pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 hidden rounded border border-[#DCE1DA] px-1.5 text-[10px] text-[#8B9893] sm:inline dark:border-white/10">
              /
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="calm-input !w-auto !text-xs font-semibold"
          >
            <option value="All">{t.players.allStatuses}</option>
            <option value="Intake Pending">{t.statusMap['Intake Pending']}</option>
            <option value="Active">{t.statusMap['Active']}</option>
            <option value="Needs Update">{t.statusMap['Needs Update']}</option>
            <option value="Paused">{t.statusMap['Paused']}</option>
            <option value="Completed">{t.statusMap['Completed']}</option>
          </select>

          <select
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="calm-input !w-auto !text-xs font-semibold"
          >
            <option value="All">{t.players.allGoals}</option>
            <option value="Fat Loss">{t.goalMap['Fat Loss']}</option>
            <option value="Muscle Gain">{t.goalMap['Muscle Gain']}</option>
            <option value="Body Recomp">{t.goalMap['Body Recomp']}</option>
            <option value="Strength">{t.goalMap['Strength']}</option>
            <option value="Athletic">{t.goalMap['Athletic']}</option>
          </select>

          <div className="flex h-[42px] items-center rounded-xl border border-[#D8DFD6] bg-[#F5F7F4] p-1 dark:border-white/10 dark:bg-[#141918]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'table'
                  ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                  : 'text-[#6B7974]'
              }`}
              title="Table"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
                viewMode === 'cards'
                  ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                  : 'text-[#6B7974]'
              }`}
              title="Cards"
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-[#E5E8E2] dark:bg-white/10" />
      ) : players.length === 0 ? (
        <div className="calm-card border-dashed p-12 text-center">
          <h3 className="text-base font-bold text-[#17201D] dark:text-white">{t.players.noMatchesTitle}</h3>
          <p className="mt-1 text-sm text-[#6B7974]">{t.players.noMatchesDesc}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button type="button" onClick={resetFilters} className="btn-secondary">
                <RotateCcw className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                {lang === 'ku' ? 'پاککردنەوەی فلتەر' : 'Reset Filters'}
              </button>
            )}
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
              <UserPlus className="h-4 w-4" />
              {t.actions.registerPlayer}
            </button>
          </div>
        </div>
      ) : viewMode === 'table' ? (
        <div className="calm-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-[#EAECE8] bg-[#F8FAF7] text-xs text-[#6B7974] uppercase dark:border-white/[0.06] dark:bg-white/[0.02] dark:text-[#8E9C97]">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">{t.players.colPlayer}</th>
                  <th className="px-4 py-3.5 font-semibold">{t.players.colSource}</th>
                  <th className="px-4 py-3.5 font-semibold">{t.players.colMetrics}</th>
                  <th className="px-4 py-3.5 font-semibold">{t.players.colGoalStatus}</th>
                  <th className="px-4 py-3.5 font-semibold">{t.players.colIntakePhotos}</th>
                  <th className="px-4 py-3.5 font-semibold">{t.players.colPlans}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EC] dark:divide-white/[0.05]">
                {players.map((p) => {
                  const bmi = calcBmi(p.current_weight_kg, p.height_cm);
                  const answered = p.answered_count || 0;
                  return (
                    <tr
                      key={p.id}
                      onMouseEnter={() => api.prefetch(`/api/players/${p.id}`)}
                      onClick={() => navigate(`/players/${p.id}`)}
                      className="cursor-pointer transition hover:bg-[#F5F7F4] dark:hover:bg-white/[0.03]"
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <PlayerAvatar
                            name={p.full_name}
                            playerId={p.id}
                            avatarFilename={p.avatar_filename}
                            photoId={p.latest_photo_id}
                            size="md"
                          />
                          <div>
                            <div className="font-bold text-[#17201D] dark:text-white">{p.full_name}</div>
                            <div className="font-mono-num text-xs text-[#7D8A85]">
                              {p.player_code} · {p.assigned_coach_name || '-'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="font-semibold text-[#2A3531] dark:text-[#E2E8E5]">{p.social_platform}</div>
                        <div className="text-[#7D8A85]" dir="ltr">
                          {p.social_handle || p.phone || '-'}
                        </div>
                      </td>
                      <td className="font-mono-num px-4 py-3.5 text-xs text-[#2A3531] dark:text-[#D9E2DF]">
                        <div>
                          <span dir="ltr" className="inline-block">
                            {p.current_weight_kg ? `${p.current_weight_kg} kg` : '-'} ·{' '}
                            {p.height_cm ? `${p.height_cm} cm` : '-'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#7D8A85]">
                          <span dir="ltr" className="inline-block">
                            {bmi ? `BMI ${bmi.value}` : `${p.age || '-'}`}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge status={p.status} />
                          <GoalBadge goal={p.goal} />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#F3F5F2] px-2.5 py-1 font-semibold text-[#2A3531] dark:bg-white/10 dark:text-[#E2E8E5]">
                            <ClipboardCheck className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                            <span className="font-mono-num">{answered}/25</span>
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-xl bg-[#F3F5F2] px-2.5 py-1 font-semibold text-[#2A3531] dark:bg-white/10 dark:text-[#E2E8E5]">
                            <Camera className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                            <span className="font-mono-num">{p.photos_count || 0}</span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <Dumbbell className="h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
                            <span className="max-w-[165px] truncate text-[#2A3531] dark:text-[#E2E8E5]">
                              <span dir="auto">{p.active_course_title || t.players.noCourseYet}</span>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Utensils className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            <span className="max-w-[165px] truncate text-[#2A3531] dark:text-[#E2E8E5]">
                              <span dir="auto">{p.active_food_plan_title || t.players.noFoodYet}</span>
                            </span>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {players.map((p) => {
            const bmi = calcBmi(p.current_weight_kg, p.height_cm);
            return (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                onMouseEnter={() => api.prefetch(`/api/players/${p.id}`)}
                className="calm-card flex flex-col justify-between p-5 transition-all hover:-translate-y-0.5 hover:border-teal-600/40 hover:shadow-md dark:hover:border-teal-500/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <PlayerAvatar
                        name={p.full_name}
                        playerId={p.id}
                        avatarFilename={p.avatar_filename}
                        photoId={p.latest_photo_id}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="font-mono-num text-xs font-bold text-[#7D8A85]">{p.player_code}</div>
                        <h3 className="truncate text-base font-bold text-[#17201D] dark:text-white">{p.full_name}</h3>
                        <div className="truncate text-xs text-[#6B7974]">
                          {p.social_platform}{' '}
                          {p.social_handle ? (
                            <>
                              · <span dir="ltr">{p.social_handle}</span>
                            </>
                          ) : (
                            ''
                          )}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>

                  <div className="calm-surface mt-4 grid grid-cols-3 gap-2 p-3 text-center text-xs">
                    <div>
                      <div className="text-[#7D8A85]">{lang === 'ku' ? 'کێش' : 'Weight'}</div>
                      <div className="font-mono-num font-bold" dir="ltr">
                        {p.current_weight_kg ? `${p.current_weight_kg} kg` : '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7D8A85]">{lang === 'ku' ? 'باڵا' : 'Height'}</div>
                      <div className="font-mono-num font-bold" dir="ltr">
                        {p.height_cm ? `${p.height_cm} cm` : '-'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7D8A85]">BMI</div>
                      <div className="font-mono-num font-bold">{bmi ? bmi.value : '-'}</div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#EAECE8] pt-3 text-xs dark:border-white/[0.06]">
                  <GoalBadge goal={p.goal} />
                  <div className="text-[#6B7974]">
                    {p.answered_count || 0}/25 · {p.photos_count || 0} {lang === 'ku' ? 'وێنە' : 'photos'} ·{' '}
                    {formatDateShort(p.joined_at, lang)}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {createOpen && (
        <Suspense fallback={null}>
          <PlayerFormModal
            open={createOpen}
            onClose={() => setCreateOpen(false)}
            onSaved={(p) => navigate(`/players/${p.id}`)}
          />
        </Suspense>
      )}

      {pdfOpen && (
        <Suspense fallback={null}>
          <PlayerPdfModal mode="multi" open={pdfOpen} onClose={() => setPdfOpen(false)} players={players} />
        </Suspense>
      )}
    </div>
  );
};
