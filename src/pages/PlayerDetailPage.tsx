import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  ClipboardList,
  Dumbbell,
  Edit3,
  FileDown,
  Flag,
  LayoutGrid,
  Pin,
  StickyNote,
  Trash2,
  Utensils,
} from 'lucide-react';
import { api } from '../api/client';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { GoalBadge, StatusBadge } from '../components/StatusBadge';
import { WeightChart } from '../components/WeightChart';
import { useAuth } from '../context/AuthContext';
import { translateGender, translateLevel, translatePose } from '../i18n/translations';
import type { PlayerDetailResponse } from '../types';
import { calcBmi, calcMacroEstimate, formatDateShort, sumFoodPlanMacros } from '../utils/format';
import { uploadEntityAvatar } from '../utils/imageCompress';

const PlayerFormModal = lazy(() =>
  import('../components/PlayerFormModal').then((m) => ({ default: m.PlayerFormModal })),
);
const PlayerPdfModal = lazy(() =>
  import('../components/PlayerPdfModal').then((m) => ({ default: m.PlayerPdfModal })),
);
const QuestionsTab = lazy(() =>
  import('../components/player/QuestionsTab').then((m) => ({ default: m.QuestionsTab })),
);
const PhotosTab = lazy(() =>
  import('../components/player/PhotosTab').then((m) => ({ default: m.PhotosTab })),
);
const CourseTab = lazy(() =>
  import('../components/player/CourseTab').then((m) => ({ default: m.CourseTab })),
);
const FoodPlanTab = lazy(() =>
  import('../components/player/FoodPlanTab').then((m) => ({ default: m.FoodPlanTab })),
);
const NotesCheckinsTab = lazy(() =>
  import('../components/player/NotesCheckinsTab').then((m) => ({ default: m.NotesCheckinsTab })),
);

const TabFallback: React.FC = () => (
  <div className="h-64 animate-pulse rounded-2xl bg-[#E4E8E2] dark:bg-white/10" />
);

type TabKey = 'overview' | 'questions' | 'photos' | 'course' | 'food' | 'notes';

export const PlayerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { lang, t, displayQuestions, notify, confirmAction } = useAuth();
  const [detail, setDetail] = useState<PlayerDetailResponse | null>(() =>
    id ? api.getPeek<PlayerDetailResponse>(`/api/players/${id}`) : null,
  );
  const [loading, setLoading] = useState<boolean>(() => !(id && api.getPeek(`/api/players/${id}`)));
  const [tab, setTab] = useState<TabKey>('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const handleQuickAvatarUpload = async (file: File) => {
    if (!id) return;
    setUploadingAvatar(true);
    try {
      await uploadEntityAvatar(`/api/players/${id}/avatar`, file);
      notify(lang === 'ku' ? 'وێنەی پرۆفایل نوێکرایەوە.' : 'Profile picture updated.', 'success');
      void loadPlayer();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const loadPlayer = useCallback(async () => {
    if (!id) return;
    const url = `/api/players/${id}`;
    const peek = api.getPeek<PlayerDetailResponse>(url);
    if (peek) {
      setDetail(peek);
      setLoading(false);
    } else {
      setDetail(null);
      setLoading(true);
    }
    try {
      const res = await api.get<PlayerDetailResponse>(url);
      setDetail(res);
    } catch (err) {
      notify((err as Error).message, 'error');
      navigate('/players');
    } finally {
      setLoading(false);
    }
  }, [id, navigate, notify]);

  useEffect(() => {
    setTab('overview');
    void loadPlayer();
  }, [id, loadPlayer]);

  const handleDeletePlayer = async () => {
    if (!detail) return;
    const msg =
      lang === 'ku'
        ? `دڵنیایت لە سڕینەوەی ${detail.player.full_name}؟`
        : `Permanently delete ${detail.player.full_name} and all their records?`;
    const ok = await confirmAction({
      message: msg,
      confirmLabel: t.actions.delete,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/players/${detail.player.id}`);
      notify(lang === 'ku' ? 'یاریزان سڕایەوە.' : 'Player deleted.', 'info');
      navigate('/players');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  if (loading || !detail) {
    return (
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="h-36 animate-pulse rounded-2xl bg-[#E5E8E2] dark:bg-white/10" />
        <div className="h-96 animate-pulse rounded-2xl bg-[#E5E8E2] dark:bg-white/10" />
      </div>
    );
  }

  const { player, answers, photos, checkins, notes, courses, foodPlans } = detail;

  const localizedAnswers = answers.map((a) => {
    const qDef = displayQuestions.find((q) => q.number === a.question_number);
    return qDef ? { ...a, category: qDef.category, label: qDef.label, hint: qDef.hint } : a;
  });

  const answeredCount = localizedAnswers.filter((a) => a.answer.trim().length > 0).length;
  const flaggedAnswers = localizedAnswers.filter((a) => a.is_flagged === 1);
  const pinnedNotes = notes.filter((n) => n.is_pinned === 1);
  const activeCourse = courses.find((c) => c.is_active === 1) || courses[0] || null;
  const activeFoodPlan = foodPlans.find((f) => f.is_active === 1) || foodPlans[0] || null;
  const bmi = calcBmi(player.current_weight_kg, player.height_cm);
  const macroEst = calcMacroEstimate(player);
  const weightDelta =
    typeof player.current_weight_kg === 'number' && typeof player.start_weight_kg === 'number'
      ? Number((player.current_weight_kg - player.start_weight_kg).toFixed(1))
      : null;

  const tabs: Array<{ key: TabKey; label: string; icon: React.ComponentType<{ className?: string }>; badge?: string }> = [
    { key: 'overview', label: t.players.tabs.overview, icon: LayoutGrid },
    { key: 'questions', label: t.players.tabs.questions, icon: ClipboardList, badge: `${answeredCount}/25` },
    { key: 'photos', label: t.players.tabs.photos, icon: Camera, badge: String(photos.length) },
    { key: 'course', label: t.players.tabs.course, icon: Dumbbell },
    { key: 'food', label: t.players.tabs.food, icon: Utensils },
    { key: 'notes', label: t.players.tabs.notes, icon: StickyNote, badge: String(notes.length) },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/players"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C6964] transition hover:text-[#17201D] dark:text-[#96A49F] dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t.players.backToList}
        </Link>
        <div className="text-xs text-[#7D8A85]">
          {formatDateShort(player.updated_at, lang)} · {player.assigned_coach_name || '-'}
        </div>
      </div>

      {/* Clean Compact Header Card */}
      <div className="calm-card p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="group relative shrink-0">
              <PlayerAvatar
                name={player.full_name}
                playerId={player.id}
                avatarFilename={player.avatar_filename}
                photoId={photos[0]?.id}
                size="lg"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                title={lang === 'ku' ? 'گۆڕینی وێنەی پرۆفایل' : 'Change profile picture'}
                className="absolute -end-1.5 -bottom-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-white bg-teal-700 text-white shadow-sm transition hover:bg-teal-600 dark:border-[#191F1D] dark:bg-teal-600"
              >
                <Camera className="h-3 w-3" />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleQuickAvatarUpload(f);
                }}
                className="hidden"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-num rounded-lg bg-[#F0F3EE] px-2 py-0.5 text-xs font-bold text-[#47544F] dark:bg-white/10 dark:text-[#C4D0CC]">
                  {player.player_code}
                </span>
                <h1 className="text-xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
                  {player.full_name}
                </h1>
                <StatusBadge status={player.status} />
                <GoalBadge goal={player.goal} />
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7974] dark:text-[#96A49F]">
                <span className="font-semibold text-[#1C2522] dark:text-[#E2E8E5]">{player.social_platform}</span>
                {player.social_handle && <span dir="ltr">({player.social_handle})</span>}
                {player.phone && <span dir="ltr">· {player.phone}</span>}
                <span>
                  · {translateGender(player.gender, lang)}
                  {player.age ? `, ${player.age}` : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setPdfOpen(true)} className="btn-primary btn-sm">
              <FileDown className="h-3.5 w-3.5" /> {t.actions.exportPdf}
            </button>
            <button type="button" onClick={() => setEditOpen(true)} className="btn-secondary btn-sm">
              <Edit3 className="h-3.5 w-3.5" /> {t.players.editProfile}
            </button>
            <button
              type="button"
              onClick={() => void handleDeletePlayer()}
              className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-xl border border-rose-200 text-rose-700 transition hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-300 dark:hover:bg-rose-950/40"
              title={t.actions.delete}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Focused 4-Tile Metrics Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#EAECE8] pt-4 lg:grid-cols-4 dark:border-white/[0.06]">
          <div className="calm-surface p-3">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#6B7974]">
              <span>{t.players.currentWeight}</span>
              {weightDelta !== null && weightDelta !== 0 && (
                <span
                  dir="ltr"
                  className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    weightDelta < 0
                      ? 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-sky-100/80 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                  }`}
                >
                  {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                </span>
              )}
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#17201D] dark:text-white">
              <span dir="ltr" className="inline-block">
                {player.current_weight_kg ?? '-'} kg{' '}
                <span className="text-xs font-normal text-[#7D8A85]">
                  ({player.start_weight_kg ?? '-'} → {player.target_weight_kg ?? '-'})
                </span>
              </span>
            </div>
          </div>
          <div className="calm-surface p-3">
            <div className="text-[11px] font-semibold text-[#6B7974]">{t.players.heightBmi}</div>
            <div className="font-mono-num mt-0.5 text-sm font-bold text-[#2A3531] dark:text-[#E2E8E5]">
              <span dir="ltr" className="inline-block">
                {player.height_cm ?? '-'} cm {bmi ? `· BMI ${bmi.value}` : ''}
              </span>
            </div>
          </div>
          <div className="calm-surface p-3">
            <div className="text-[11px] font-semibold text-[#6B7974]">{t.players.tdeeTarget}</div>
            <div className="font-mono-num mt-0.5 text-sm font-bold text-teal-700 dark:text-teal-400">
              <span dir="ltr" className="inline-block">
                {macroEst.tdee} · {macroEst.targetCalories} kcal
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTab('questions')}
            className="calm-surface group cursor-pointer p-3 text-start transition hover:border-teal-600/40 hover:bg-teal-50/35 dark:hover:bg-teal-950/20"
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#6B7974]">
              <span>
                {t.players.questions25} · {t.players.bodyPhotos}
              </span>
              <span className="font-bold text-teal-700 opacity-85 group-hover:opacity-100 dark:text-teal-400">
                {t.players.overview.open}
              </span>
            </div>
            <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#17201D] dark:text-white">
              {answeredCount}/25 · {photos.length} {lang === 'ku' ? 'وێنە' : 'photos'}
            </div>
          </button>
        </div>

        {player.medical_alert && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/75 px-4 py-2.5 text-xs font-semibold text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/35 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <span className="font-extrabold">{t.players.medicalAlert}</span>{' '}
              <span dir="auto">{player.medical_alert}</span>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="calm-card flex gap-1.5 overflow-x-auto p-1.5">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onMouseEnter={() => {
                if (item.key === 'course') {
                  api.prefetch('/api/courses/templates');
                  api.prefetch('/api/courses/exercises');
                } else if (item.key === 'food') {
                  api.prefetch('/api/food-plans/templates');
                  api.prefetch('/api/food-plans/foods');
                }
              }}
              onClick={() => setTab(item.key)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                active
                  ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                  : 'text-[#55635E] hover:bg-[#F3F5F2] dark:text-[#96A49F] dark:hover:bg-white/[0.06]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`font-mono-num rounded-full px-2 py-0.5 text-[10px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#E9EDE7] text-[#394540] dark:bg-white/10 dark:text-[#C4D0CC]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            {player.coach_summary && (
              <div className="calm-card p-5">
                <h3 className="mb-1.5 text-sm font-bold text-[#17201D] dark:text-white">
                  {t.players.overview.coachOverview}
                </h3>
                <p className="text-sm leading-relaxed text-[#47544F] dark:text-[#B8C4BF]">
                  <span dir="auto">{player.coach_summary}</span>
                </p>
              </div>
            )}

            <div className="calm-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#17201D] dark:text-white">
                  {t.players.overview.weightProgress}
                </h3>
                <button
                  type="button"
                  onClick={() => setTab('notes')}
                  className="text-xs font-bold text-teal-700 hover:text-teal-600 dark:text-teal-400"
                >
                  {t.players.overview.logCheckin}
                </button>
              </div>
              <WeightChart checkins={checkins} targetWeight={player.target_weight_kg} />
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="calm-card p-5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-teal-700 uppercase dark:text-teal-400">
                    <Dumbbell className="h-4 w-4" /> {t.players.overview.activeCourse}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('course')}
                    className="text-xs font-semibold text-[#6B7974] hover:text-[#17201D] dark:hover:text-white"
                  >
                    {t.players.overview.open}
                  </button>
                </div>
                {activeCourse ? (
                  <div>
                    <div className="font-bold text-[#17201D] dark:text-white">
                      <span dir="auto">{activeCourse.title}</span>
                    </div>
                    <div className="mt-1 text-xs text-[#6B7974]">
                      {activeCourse.days_per_week} {lang === 'ku' ? 'ڕۆژ' : 'days'} ·{' '}
                      {translateLevel(activeCourse.level, lang)} · {formatDateShort(activeCourse.start_date, lang)}
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('course')}
                    className="mt-2 cursor-pointer rounded-xl border border-dashed border-[#D0D8CE] px-3 py-2 text-xs font-semibold text-[#5C6964] transition hover:border-teal-600 hover:text-teal-700 dark:border-white/15 dark:text-[#9AA8A3] dark:hover:border-teal-400 dark:hover:text-teal-300"
                  >
                    {t.players.overview.assignCourse}
                  </button>
                )}
              </div>

              <div className="calm-card p-5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 uppercase dark:text-amber-400">
                    <Utensils className="h-4 w-4" /> {t.players.overview.activeFood}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('food')}
                    className="text-xs font-semibold text-[#6B7974] hover:text-[#17201D] dark:hover:text-white"
                  >
                    {t.players.overview.open}
                  </button>
                </div>
                {activeFoodPlan ? (
                  <div>
                    <div className="font-bold text-[#17201D] dark:text-white">
                      <span dir="auto">{activeFoodPlan.title}</span>
                    </div>
                    <div className="font-mono-num mt-1 text-xs text-[#6B7974]">
                      <span dir="ltr" className="inline-block">
                        {sumFoodPlanMacros(activeFoodPlan.meals).calories} kcal · {activeFoodPlan.target_calories} kcal
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTab('food')}
                    className="mt-2 cursor-pointer rounded-xl border border-dashed border-[#D0D8CE] px-3 py-2 text-xs font-semibold text-[#5C6964] transition hover:border-teal-600 hover:text-teal-700 dark:border-white/15 dark:text-[#9AA8A3] dark:hover:border-teal-400 dark:hover:text-teal-300"
                  >
                    {t.players.overview.assignFood}
                  </button>
                )}
              </div>
            </div>

            <div className="calm-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-bold text-teal-700 uppercase dark:text-teal-400">
                    <ClipboardList className="h-4 w-4" /> {t.players.questions25}
                  </span>
                  <p className="mt-1 text-xs text-[#6B7974]">
                    {lang === 'ku'
                      ? `${answeredCount} لە ٢٥ پرسیار وەڵام دراونەتەوە · پەیستی خێرای نامەی سۆشیاڵ میدیا بەردەستە`
                      : `${answeredCount} of 25 intake questions answered · Smart Paste from social DM ready`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('questions')}
                  className="btn-secondary btn-sm"
                >
                  {lang === 'ku' ? 'نووسین / بینینی ٢٥ پرسیار' : 'Answer / View 25 Questions'}
                </button>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#ECEFE9] dark:bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-teal-600 transition-all duration-300 dark:bg-teal-400"
                  style={{ width: `${Math.min(100, Math.round((answeredCount / 25) * 100))}%` }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-5">
            {flaggedAnswers.length > 0 && (
              <div className="calm-card border-rose-200/80 p-5 dark:border-rose-900/50">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-rose-700 uppercase dark:text-rose-400">
                    <Flag className="h-3.5 w-3.5" /> {t.players.overview.flaggedAnswers}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('questions')}
                    className="cursor-pointer text-xs font-semibold text-[#6B7974] hover:text-[#17201D] dark:text-[#8FA099] dark:hover:text-white"
                  >
                    {t.players.overview.view25Qs}
                  </button>
                </div>
                <div className="space-y-2">
                  {flaggedAnswers.map((fa) => (
                    <div key={fa.question_number} className="rounded-xl bg-rose-50/75 p-3 text-xs dark:bg-rose-950/30">
                      <div className="font-bold text-rose-800 dark:text-rose-300">
                        #{fa.question_number} · {fa.label}
                      </div>
                      <div className="mt-1 text-[#2A3531] dark:text-[#E2E8E5]">
                        <span dir="auto">{fa.answer}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="calm-card p-5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 uppercase dark:text-amber-400">
                  <Pin className="h-3.5 w-3.5" /> {t.players.overview.pinnedNotes}
                </span>
                <button
                  type="button"
                  onClick={() => setTab('notes')}
                  className="cursor-pointer text-xs font-semibold text-[#6B7974] hover:text-[#17201D] dark:text-[#8FA099] dark:hover:text-white"
                >
                  {t.players.overview.allNotes}
                </button>
              </div>
              {pinnedNotes.length === 0 ? (
                <p className="text-xs text-[#7D8A85]">{t.players.overview.noPinnedNotes}</p>
              ) : (
                <div className="space-y-2">
                  {pinnedNotes.map((pn) => (
                    <div key={pn.id} className="rounded-xl bg-amber-50/70 p-3 text-xs dark:bg-amber-950/30">
                      {pn.title && (
                        <div className="font-bold text-[#17201D] dark:text-white">
                          <span dir="auto">{pn.title}</span>
                        </div>
                      )}
                      <p className="mt-0.5 text-[#47544F] dark:text-[#C4D0CC]">
                        <span dir="auto">{pn.content}</span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="calm-card p-5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-sky-700 uppercase dark:text-sky-400">
                  <Camera className="h-3.5 w-3.5" /> {t.players.overview.latestPhotos}
                </span>
                <button
                  type="button"
                  onClick={() => setTab('photos')}
                  className="cursor-pointer text-xs font-semibold text-[#6B7974] hover:text-[#17201D] dark:text-[#8FA099] dark:hover:text-white"
                >
                  {t.players.overview.gallery}
                </button>
              </div>
              {photos.length === 0 ? (
                <p className="text-xs text-[#7D8A85]">{t.players.overview.noPhotos}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {photos.slice(0, 4).map((ph) => (
                    <div
                      key={ph.id}
                      onClick={() => setTab('photos')}
                      className="cursor-pointer overflow-hidden rounded-xl border border-[#DCE1DA] bg-[#141918] dark:border-white/10"
                    >
                      <img
                        src={`/api/players/${player.id}/photos/${ph.id}/file`}
                        alt={ph.pose}
                        loading="lazy"
                        decoding="async"
                        className="h-28 w-full object-cover"
                      />
                      <div className="bg-white px-2.5 py-1.5 text-[10px] font-semibold text-[#2A3531] dark:bg-[#191F1D] dark:text-[#D9E2DF]">
                        {translatePose(ph.pose, lang)} · {ph.taken_date.slice(5)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'questions' && (
        <Suspense fallback={<TabFallback />}>
          <QuestionsTab playerId={player.id} initialAnswers={localizedAnswers} onSaved={() => void loadPlayer()} />
        </Suspense>
      )}

      {tab === 'photos' && (
        <Suspense fallback={<TabFallback />}>
          <PhotosTab
            playerId={player.id}
            photos={photos}
            currentWeight={player.current_weight_kg}
            onUpdated={() => void loadPlayer()}
          />
        </Suspense>
      )}

      {tab === 'course' && (
        <Suspense fallback={<TabFallback />}>
          <CourseTab player={player} courses={courses} onUpdated={() => void loadPlayer()} />
        </Suspense>
      )}

      {tab === 'food' && (
        <Suspense fallback={<TabFallback />}>
          <FoodPlanTab player={player} foodPlans={foodPlans} onUpdated={() => void loadPlayer()} />
        </Suspense>
      )}

      {tab === 'notes' && (
        <Suspense fallback={<TabFallback />}>
          <NotesCheckinsTab
            playerId={player.id}
            targetWeight={player.target_weight_kg}
            checkins={checkins}
            notes={notes}
            onUpdated={() => void loadPlayer()}
          />
        </Suspense>
      )}

      {editOpen && (
        <Suspense fallback={null}>
          <PlayerFormModal
            open={editOpen}
            onClose={() => setEditOpen(false)}
            player={player}
            onSaved={() => void loadPlayer()}
          />
        </Suspense>
      )}

      {pdfOpen && (
        <Suspense fallback={null}>
          <PlayerPdfModal mode="single" open={pdfOpen} onClose={() => setPdfOpen(false)} detail={detail} />
        </Suspense>
      )}
    </div>
  );
};
