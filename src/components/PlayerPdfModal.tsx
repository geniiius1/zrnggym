import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Camera,
  ClipboardCheck,
  ClipboardList,
  Dumbbell,
  FileDown,
  Flag,
  Pin,
  Printer,
  StickyNote,
  Utensils,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  translateGender,
  translateLevel,
  translateMuscle,
  translateNoteCategory,
  translatePose,
} from '../i18n/translations';
import type { PlayerDetailResponse, PlayerSummary } from '../types';
import { calcBmi, calcMacroEstimate, formatDateShort, sumFoodPlanMacros } from '../utils/format';
import { Modal } from './Modal';
import { PlayerAvatar } from './PlayerAvatar';
import { GoalBadge, StatusBadge } from './StatusBadge';
import { WeightChart } from './WeightChart';

interface SinglePlayerPdfProps {
  mode: 'single';
  open: boolean;
  onClose: () => void;
  detail: PlayerDetailResponse;
}

interface MultiPlayerPdfProps {
  mode: 'multi';
  open: boolean;
  onClose: () => void;
  players: PlayerSummary[];
}

type PlayerPdfModalProps = SinglePlayerPdfProps | MultiPlayerPdfProps;

export const PlayerPdfModal: React.FC<PlayerPdfModalProps> = (props) => {
  const { gym, lang, t, displayQuestions, notify } = useAuth();
  const isKu = lang === 'ku';
  const { open, onClose, mode } = props;

  const [layout, setLayout] = useState<'roster' | 'dossiers'>(mode === 'single' ? 'dossiers' : 'roster');
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeQuestions, setIncludeQuestions] = useState(true);
  const [answeredOnly, setAnsweredOnly] = useState(false);
  const [includeCourse, setIncludeCourse] = useState(true);
  const [includeFoodPlan, setIncludeFoodPlan] = useState(true);
  const [includeNotes, setIncludeNotes] = useState(true);

  const [bulkDetails, setBulkDetails] = useState<PlayerDetailResponse[]>([]);
  const [loadingBulk, setLoadingBulk] = useState(false);

  const multiPlayerIdsKey = mode === 'multi' ? props.players.map((p) => p.id).join(',') : '';

  useEffect(() => {
    if (!open || mode !== 'multi' || layout !== 'dossiers') return;
    const ids = multiPlayerIdsKey ? multiPlayerIdsKey.split(',').map(Number) : [];
    if (ids.length === 0) {
      setBulkDetails([]);
      return;
    }
    setLoadingBulk(true);
    api
      .post<{ players: PlayerDetailResponse[] }>('/api/players/export', { ids })
      .then((res) => setBulkDetails(res.players))
      .catch((err) => notify((err as Error).message, 'error'))
      .finally(() => setLoadingBulk(false));
  }, [open, mode, layout, multiPlayerIdsKey, notify]);

  if (!open) return null;

  const handlePrintPdf = () => {
    window.print();
  };

  const todayStr = formatDateShort(new Date().toISOString().slice(0, 10), lang);

  const renderBrandHeader = (badgeText: string) => (
    <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-[#DCE1DA] bg-[#F7F9F6] px-5 py-4 print-break-inside-avoid">
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F6D66] text-teal-50">
          <Dumbbell className="h-5 w-5 stroke-[2.2]" />
        </div>
        <div className="min-w-0">
          <div className="text-lg font-extrabold tracking-tight text-[#17201D]">{gym.gymName}</div>
          <div className="text-xs font-medium text-[#5C6964]">{gym.gymTagline || t.appSubtitle}</div>
          {(gym.gymSocial || gym.gymPhone || gym.gymAddress) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#6B7974]">
              {gym.gymSocial && <span dir="ltr">{gym.gymSocial}</span>}
              {gym.gymPhone && <span dir="ltr">· {gym.gymPhone}</span>}
              {gym.gymAddress && <span>· {gym.gymAddress}</span>}
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 text-end">
        <span className="inline-block rounded-xl bg-[#0F6D66] px-3 py-1 text-[11px] font-bold text-white">
          {badgeText}
        </span>
        <div className="mt-1.5 text-[11px] font-medium text-[#6B7974]">
          {isKu ? 'ڕێکەوت:' : 'Exported:'} {todayStr}
        </div>
      </div>
    </div>
  );

  const renderPlayerDossier = (d: PlayerDetailResponse, index: number) => {
    const { player, answers, photos, checkins, notes, courses, foodPlans } = d;
    const localizedAnswers = answers.map((a) => {
      const qDef = displayQuestions.find((q) => q.number === a.question_number);
      return qDef ? { ...a, category: qDef.category, label: qDef.label } : a;
    });

    const answeredCount = localizedAnswers.filter((a) => a.answer.trim().length > 0).length;
    const bmi = calcBmi(player.current_weight_kg, player.height_cm);
    const macros = calcMacroEstimate(player);
    const weightDelta =
      typeof player.current_weight_kg === 'number' && typeof player.start_weight_kg === 'number'
        ? Number((player.current_weight_kg - player.start_weight_kg).toFixed(1))
        : null;
    const activeCourse = courses.find((c) => c.is_active === 1) || courses[0] || null;
    const activeFood = foodPlans.find((f) => f.is_active === 1) || foodPlans[0] || null;
    const visibleAnswers = answeredOnly ? localizedAnswers.filter((a) => a.answer.trim().length > 0) : localizedAnswers;

    return (
      <div key={player.id} className={index > 0 ? 'print-page-break space-y-5 pt-2' : 'space-y-5'}>
        {renderBrandHeader(`${player.player_code} · ${player.full_name}`)}

        {/* Hero Profile Studio Card matching PlayerDetailPage */}
        <div className="print-break-inside-avoid rounded-2xl border border-[#DCE1DA] bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <PlayerAvatar
                playerId={player.id}
                name={player.full_name}
                avatarFilename={player.avatar_filename}
                photoId={photos[0]?.id}
                size="lg"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num rounded-lg bg-[#F0F3EE] px-2 py-0.5 text-xs font-bold text-[#47544F]">
                    {player.player_code}
                  </span>
                  <h2 className="text-lg font-extrabold tracking-tight text-[#17201D]">{player.full_name}</h2>
                  <StatusBadge status={player.status} forceLight />
                  <GoalBadge goal={player.goal} forceLight />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B7974]">
                  <span className="font-semibold text-[#1C2522]">{player.social_platform}</span>
                  {player.social_handle && <span dir="ltr">({player.social_handle})</span>}
                  {player.phone && <span dir="ltr">· {player.phone}</span>}
                  <span>
                    · {translateGender(player.gender, lang)}
                    {player.age ? `, ${player.age}` : ''}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-end text-xs text-[#6B7974]">
              <div className="font-semibold text-[#17201D]">
                {isKu ? 'ڕاهێنەر:' : 'Coach:'} {player.assigned_coach_name || '-'}
              </div>
              <div className="mt-0.5">{formatDateShort(player.joined_at, lang)}</div>
            </div>
          </div>

          {/* Focused 4-Tile Studio Metrics Strip */}
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[#EAECE8] pt-4 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E4E8E2] bg-[#F7F9F6] p-3">
              <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold text-[#6B7974]">
                <span>{t.players.currentWeight}</span>
                {weightDelta !== null && weightDelta !== 0 && (
                  <span
                    dir="ltr"
                    className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      weightDelta < 0 ? 'bg-emerald-100/80 text-emerald-800' : 'bg-sky-100/80 text-sky-800'
                    }`}
                  >
                    {weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg
                  </span>
                )}
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#17201D]">
                <span dir="ltr" className="inline-block">
                  {player.current_weight_kg ?? '-'} kg{' '}
                  <span className="text-[11px] font-normal text-[#7D8A85]">
                    ({player.start_weight_kg ?? '-'} → {player.target_weight_kg ?? '-'})
                  </span>
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E4E8E2] bg-[#F7F9F6] p-3">
              <div className="text-[11px] font-semibold text-[#6B7974]">{t.players.heightBmi}</div>
              <div className="font-mono-num mt-0.5 text-sm font-bold text-[#2A3531]">
                <span dir="ltr" className="inline-block">
                  {player.height_cm ?? '-'} cm {bmi ? `· BMI ${bmi.value}` : ''}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E4E8E2] bg-[#F7F9F6] p-3">
              <div className="text-[11px] font-semibold text-[#6B7974]">{t.players.tdeeTarget}</div>
              <div className="font-mono-num mt-0.5 text-sm font-bold text-[#0F6D66]">
                <span dir="ltr" className="inline-block">
                  {macros.tdee} · {macros.targetCalories} kcal
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#E4E8E2] bg-[#F7F9F6] p-3">
              <div className="text-[11px] font-semibold text-[#6B7974]">
                {t.players.questions25} · {t.players.bodyPhotos}
              </div>
              <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[#17201D]">
                {answeredCount}/25 · {photos.length} {isKu ? 'وێنە' : 'photos'}
              </div>
            </div>
          </div>

          {player.medical_alert && (
            <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs font-semibold text-rose-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <div>
                <span className="font-extrabold">{t.players.medicalAlert}</span>{' '}
                <span dir="auto">{player.medical_alert}</span>
              </div>
            </div>
          )}

          {player.coach_summary && (
            <div className="mt-3 rounded-xl border border-[#EAECE8] bg-[#FAFBF9] px-3.5 py-2.5 text-xs leading-relaxed text-[#47544F]">
              <strong className="text-[#17201D]">{t.players.overview.coachOverview}:</strong>{' '}
              <span dir="auto">{player.coach_summary}</span>
            </div>
          )}
        </div>

        {/* Body Photos Grid */}
        {includePhotos && photos.length > 0 && (
          <div className="print-break-inside-avoid rounded-2xl border border-[#DCE1DA] bg-white p-5">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-sky-700 uppercase">
              <Camera className="h-4 w-4" />
              {isKu ? `وێنەکانی لەش (${photos.length})` : `Body Check-In Photos (${photos.length})`}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {photos.map((ph) => (
                <div
                  key={ph.id}
                  className="overflow-hidden rounded-2xl border border-[#DCE1DA] bg-[#F5F7F4]"
                >
                  <div className="relative h-44 bg-[#EEF1EC]">
                    <img
                      src={`/api/players/${player.id}/photos/${ph.id}/file`}
                      alt={`${player.full_name} ${ph.pose}`}
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute start-2.5 top-2.5 rounded-full bg-[#0F6D66] px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {translatePose(ph.pose, lang)}
                    </span>
                  </div>
                  <div className="bg-white px-3 py-2 text-[11px] text-[#47544F]">
                    <div className="flex items-center justify-between font-bold text-[#17201D]">
                      <span>{formatDateShort(ph.taken_date, lang)}</span>
                      {ph.weight_kg ? (
                        <span className="font-mono-num text-[#0F6D66]" dir="ltr">
                          {ph.weight_kg} kg
                        </span>
                      ) : null}
                    </div>
                    {ph.notes && <div className="mt-0.5 truncate text-[10px] text-[#6B7974]">{ph.notes}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 25 Intake Questions Matching QuestionsTab Cards */}
        {includeQuestions && visibleAnswers.length > 0 && (
          <div className="rounded-2xl border border-[#DCE1DA] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#0F6D66] uppercase">
                <ClipboardList className="h-4 w-4" />
                {isKu
                  ? `٢٥ پرسیاری هەڵسەنگاندن (${answeredCount}/٢٥)`
                  : `25 Intake Questions (${answeredCount}/25)`}
              </div>
              <div className="h-2 w-24 overflow-hidden rounded-full bg-[#E6EAE3]">
                <div
                  className="h-full rounded-full bg-[#0F6D66]"
                  style={{ width: `${Math.min(100, Math.round((answeredCount / 25) * 100))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {visibleAnswers.map((a) => (
                <div
                  key={a.question_number}
                  className={`print-break-inside-avoid rounded-xl border p-3 text-xs ${
                    a.is_flagged ? 'border-rose-300 bg-rose-50/75' : 'border-[#E4E8E2] bg-[#FAFBF9]'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span className="font-mono-num inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-[#0F6D66] px-1 text-[10px] font-bold text-white">
                      {a.question_number}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="font-bold leading-snug text-[#17201D]">{a.label}</div>
                        {a.is_flagged ? <Flag className="h-3.5 w-3.5 shrink-0 text-rose-600" /> : null}
                      </div>
                      <div className="mt-1 whitespace-pre-wrap leading-relaxed text-[#47544F]">
                        {a.answer.trim() ? <span dir="auto">{a.answer}</span> : <span className="text-[#8B9893] italic">-</span>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active GYM Course */}
        {includeCourse && activeCourse && (
          <div className="space-y-3 rounded-2xl border border-[#DCE1DA] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#0F6D66] uppercase">
                <Dumbbell className="h-4 w-4" />
                {t.players.overview.activeCourse} · <span dir="auto">{activeCourse.title}</span>
              </div>
              <span className="text-xs font-semibold text-[#6B7974]">
                {activeCourse.days_per_week} {isKu ? 'ڕۆژ/هەفتە' : 'Days/Wk'} ·{' '}
                {translateLevel(activeCourse.level, lang)} · {activeCourse.duration_weeks}{' '}
                {isKu ? 'هەفتە' : 'Weeks'}
              </span>
            </div>

            {activeCourse.days.map((day) => (
              <div
                key={day.dayNumber}
                className="print-break-inside-avoid overflow-hidden rounded-xl border border-[#DCE1DA] bg-white"
              >
                <div className="flex items-center justify-between border-b border-[#EAECE8] bg-[#F7F9F6] px-3.5 py-2 text-xs font-bold text-[#17201D]">
                  <span dir="auto">{day.title}</span>
                  {day.focus && (
                    <span dir="auto" className="text-[11px] font-medium text-[#6B7974]">
                      {day.focus}
                    </span>
                  )}
                </div>
                {day.warmup && (
                  <div className="border-b border-[#F0F2EE] bg-[#FAFBF9] px-3.5 py-1.5 text-[11px] text-[#5C6964]">
                    <strong>{isKu ? 'گەرمکردن:' : 'Warm-Up:'}</strong> <span dir="auto">{day.warmup}</span>
                  </div>
                )}
                <table className="w-full text-start text-[11px]">
                  <thead>
                    <tr className="border-b border-[#EAECE8] text-[10px] text-[#6B7974] uppercase">
                      <th className="px-3 py-1.5">#</th>
                      <th className="px-3 py-1.5">{isKu ? 'ڕاهێنان' : 'Exercise'}</th>
                      <th className="px-2 py-1.5">{isKu ? 'سێت' : 'Sets'}</th>
                      <th className="px-2 py-1.5">{isKu ? 'دووبارە' : 'Reps'}</th>
                      <th className="px-2 py-1.5">{isKu ? 'پشوو' : 'Rest'}</th>
                      <th className="px-3 py-1.5">{isKu ? 'تێبینی' : 'Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2EE]">
                    {day.exercises.map((ex, i) => (
                      <tr key={i}>
                        <td className="font-mono-num px-3 py-1.5 text-[#8B9893]">{i + 1}</td>
                        <td className="px-3 py-1.5 font-semibold text-[#17201D]">
                          <span dir="auto">{ex.name}</span>
                          {ex.muscleGroup ? (
                            <span className="ms-1 text-[10px] font-normal text-[#7D8A85]">
                              ({translateMuscle(ex.muscleGroup, lang)})
                            </span>
                          ) : null}
                        </td>
                        <td className="font-mono-num px-2 py-1.5 font-bold">{ex.sets}</td>
                        <td className="font-mono-num px-2 py-1.5 font-bold">{ex.reps}</td>
                        <td className="font-mono-num px-2 py-1.5">{ex.rest}</td>
                        <td className="px-3 py-1.5 text-[#5C6964]">
                          <span dir="auto">{ex.notes || '-'}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        )}

        {/* Active Food Plan */}
        {includeFoodPlan &&
          activeFood &&
          (() => {
            const totals = sumFoodPlanMacros(activeFood.meals);
            return (
              <div className="space-y-3 rounded-2xl border border-[#DCE1DA] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-amber-700 uppercase">
                    <Utensils className="h-4 w-4" />
                    {t.players.overview.activeFood} · <span dir="auto">{activeFood.title}</span>
                  </div>
                  <span className="text-xs font-semibold text-[#6B7974]">
                    {isKu
                      ? `ئاو: ${activeFood.water_liters} لیتر / ڕۆژ`
                      : `Water: ${activeFood.water_liters} L / day`}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2.5 rounded-xl border border-[#E4E8E2] bg-[#F7F9F6] p-3 text-center text-xs">
                  <div>
                    <div className="text-[10px] font-semibold text-[#6B7974]">{isKu ? 'کالۆری' : 'Calories'}</div>
                    <div className="font-mono-num text-sm font-extrabold text-[#0F6D66]" dir="ltr">
                      {totals.calories} kcal
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-[#6B7974]">{isKu ? 'پرۆتین' : 'Protein'}</div>
                    <div className="font-mono-num text-sm font-extrabold text-[#17201D]">
                      {totals.protein}
                      {isKu ? 'گ' : 'g'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-[#6B7974]">{isKu ? 'کارب' : 'Carbs'}</div>
                    <div className="font-mono-num text-sm font-extrabold text-[#17201D]">
                      {totals.carbs}
                      {isKu ? 'گ' : 'g'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-[#6B7974]">{isKu ? 'چەوری' : 'Fats'}</div>
                    <div className="font-mono-num text-sm font-extrabold text-[#17201D]">
                      {totals.fats}
                      {isKu ? 'گ' : 'g'}
                    </div>
                  </div>
                </div>

                {activeFood.meals.map((meal) => (
                  <div
                    key={meal.mealNumber}
                    className="print-break-inside-avoid overflow-hidden rounded-xl border border-[#DCE1DA]"
                  >
                    <div className="flex items-center justify-between border-b border-[#EAECE8] bg-[#F7F9F6] px-3.5 py-2 text-xs font-bold text-[#17201D]">
                      <span dir="auto">{meal.name}</span>
                      {meal.timeHint && (
                        <span dir="ltr" className="font-normal text-[#6B7974]">
                          {meal.timeHint}
                        </span>
                      )}
                    </div>
                    <table className="w-full text-start text-[11px]">
                      <tbody className="divide-y divide-[#F0F2EE]">
                        {meal.items.map((it, idx) => (
                          <tr key={idx}>
                            <td className="px-3.5 py-1.5 font-semibold text-[#17201D]">
                              <span dir="auto">{it.foodName}</span>
                            </td>
                            <td className="px-2 py-1.5 text-[#5C6964]">
                              <span dir="auto">{it.quantityLabel}</span>
                            </td>
                            <td className="font-mono-num px-3.5 py-1.5 text-end text-[#0F6D66]">
                              {Math.round(it.calories)} {isKu ? 'کالۆری' : 'kcal'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            );
          })()}

        {/* Weight Trend Chart + Notes & Check-ins */}
        {includeNotes && (notes.length > 0 || checkins.length > 0) && (
          <div className="space-y-4">
            {checkins.length > 0 && (
              <div className="print-break-inside-avoid rounded-2xl border border-[#DCE1DA] bg-white p-5">
                <div className="mb-2 text-xs font-bold tracking-wider text-[#0F6D66] uppercase">
                  {t.players.overview.weightProgress}
                </div>
                <WeightChart checkins={checkins} targetWeight={player.target_weight_kg} />
              </div>
            )}

            <div className="print-break-inside-avoid grid grid-cols-1 gap-4 sm:grid-cols-2">
              {notes.length > 0 && (
                <div className="rounded-2xl border border-[#DCE1DA] bg-white p-4">
                  <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-700 uppercase">
                    <StickyNote className="h-3.5 w-3.5" />
                    {isKu ? `تێبینییەکانی ڕاهێنەر (${notes.length})` : `Coach Notes (${notes.length})`}
                  </div>
                  <div className="space-y-2 text-xs">
                    {notes.map((n) => (
                      <div key={n.id} className="rounded-xl border border-[#EAECE8] bg-[#FAFBF9] p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#394540]">
                            {translateNoteCategory(n.category, lang)}
                          </span>
                          {n.is_pinned ? <Pin className="h-3 w-3 text-amber-600" /> : null}
                        </div>
                        {n.title && (
                          <div className="mt-1 font-bold text-[#17201D]">
                            <span dir="auto">{n.title}</span>
                          </div>
                        )}
                        <div className="mt-0.5 text-[#47544F]">
                          <span dir="auto">{n.content}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {checkins.length > 0 && (
                <div className="rounded-2xl border border-[#DCE1DA] bg-white p-4">
                  <div className="mb-2.5 text-xs font-bold tracking-wider text-[#17201D] uppercase">
                    {isKu ? `مێژووی پێوانەکان (${checkins.length})` : `Measurement Check-Ins (${checkins.length})`}
                  </div>
                  <table className="w-full text-start text-[11px]">
                    <thead>
                      <tr className="border-b border-[#EAECE8] text-[10px] text-[#6B7974]">
                        <th className="py-1.5">{isKu ? 'ڕێکەوت' : 'Date'}</th>
                        <th className="py-1.5">{isKu ? 'کێش' : 'Weight'}</th>
                        <th className="py-1.5">{isKu ? 'کەمەر' : 'Waist'}</th>
                        <th className="py-1.5">BF%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F2EE]">
                      {checkins.map((c) => (
                        <tr key={c.id}>
                          <td className="py-1.5">{formatDateShort(c.checkin_date, lang)}</td>
                          <td className="font-mono-num font-bold text-[#0F6D66]">
                            <span dir="ltr" className="inline-block">
                              {c.weight_kg ? `${c.weight_kg} kg` : '-'}
                            </span>
                          </td>
                          <td className="font-mono-num">
                            <span dir="ltr" className="inline-block">
                              {c.waist_cm ? `${c.waist_cm} cm` : '-'}
                            </span>
                          </td>
                          <td className="font-mono-num">
                            <span dir="ltr" className="inline-block">
                              {c.body_fat_pct ? `${c.body_fat_pct}%` : '-'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderRosterTable = (players: PlayerSummary[]) => (
    <div className="space-y-4">
      {renderBrandHeader(isKu ? `خشتەی یاریزانان (${players.length})` : `Players Roster (${players.length})`)}

      <div className="overflow-hidden rounded-2xl border border-[#DCE1DA] bg-white">
        <table className="w-full border-collapse text-start text-xs">
          <thead>
            <tr className="border-b border-[#EAECE8] bg-[#F7F9F6] text-[11px] text-[#6B7974] uppercase">
              <th className="px-4 py-3 font-semibold">{t.players.colPlayer}</th>
              <th className="px-3 py-3 font-semibold">{t.players.colSource}</th>
              <th className="px-3 py-3 font-semibold">{t.players.colMetrics}</th>
              <th className="px-3 py-3 font-semibold">{t.players.colGoalStatus}</th>
              <th className="px-3 py-3 font-semibold">{t.players.colIntakePhotos}</th>
              <th className="px-3 py-3 font-semibold">{t.players.colPlans}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF1EC]">
            {players.map((p) => {
              const bmi = calcBmi(p.current_weight_kg, p.height_cm);
              const answered = p.answered_count || 0;
              return (
                <tr key={p.id} className="print-break-inside-avoid">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        name={p.full_name}
                        playerId={p.id}
                        avatarFilename={p.avatar_filename}
                        photoId={p.latest_photo_id}
                        size="sm"
                      />
                      <div>
                        <div className="font-bold text-[#17201D]">{p.full_name}</div>
                        <div className="font-mono-num text-[10px] text-[#7D8A85]">
                          {p.player_code} · {translateGender(p.gender, lang)}
                          {p.age ? ` · ${p.age}` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[11px]">
                    <div className="font-semibold text-[#2A3531]">{p.social_platform}</div>
                    <div className="text-[#6B7974]" dir="ltr">
                      {p.social_handle || p.phone || '-'}
                    </div>
                  </td>
                  <td className="font-mono-num px-3 py-3 text-[11px] text-[#2A3531]">
                    <div dir="ltr" className="inline-block font-semibold">
                      {p.current_weight_kg ? `${p.current_weight_kg} kg` : '-'} ·{' '}
                      {p.height_cm ? `${p.height_cm} cm` : '-'}
                    </div>
                    <div className="text-[10px] text-[#7D8A85]">
                      {isKu ? 'ئامانج:' : 'Target:'}{' '}
                      <span dir="ltr" className="inline-block">
                        {p.target_weight_kg ? `${p.target_weight_kg} kg` : '-'} {bmi ? `· BMI ${bmi.value}` : ''}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={p.status} forceLight />
                      <GoalBadge goal={p.goal} forceLight />
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3F5F2] px-2 py-0.5 font-semibold text-[#2A3531]">
                        <ClipboardCheck className="h-3 w-3 text-[#0F6D66]" />
                        <span className="font-mono-num">{answered}/25</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3F5F2] px-2 py-0.5 font-semibold text-[#2A3531]">
                        <Camera className="h-3 w-3 text-sky-600" />
                        <span className="font-mono-num">{p.photos_count || 0}</span>
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-[11px]">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1 text-[#2A3531]">
                        <Dumbbell className="h-3 w-3 shrink-0 text-[#0F6D66]" />
                        <span dir="auto">{p.active_course_title || '-'}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[#5C6964]">
                        <Utensils className="h-3 w-3 shrink-0 text-amber-600" />
                        <span dir="auto">{p.active_food_plan_title || '-'}</span>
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
  );

  const PreviewDocument = () => (
    <div className="pdf-light-sheet bg-white p-5 text-[#17201D] print:p-0" dir={isKu ? 'rtl' : 'ltr'}>
      {mode === 'single' ? (
        renderPlayerDossier(props.detail, 0)
      ) : layout === 'roster' ? (
        renderRosterTable(props.players)
      ) : loadingBulk ? (
        <div className="py-12 text-center text-sm text-[#6B7974]">...</div>
      ) : (
        bulkDetails.map((d, idx) => renderPlayerDossier(d, idx))
      )}
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={
          mode === 'single'
            ? `${t.pdf.exportPlayerTitle} · ${props.detail.player.full_name}`
            : `${t.pdf.exportPlayersTitle} (${props.players.length})`
        }
        subtitle={t.pdf.subtitle}
        maxWidthClass="max-w-5xl"
      >
        <div className="space-y-4">
          <div className="calm-surface flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              {mode === 'multi' && (
                <div className="flex rounded-xl border border-[#D8DFD6] bg-white p-0.5 dark:border-white/10 dark:bg-[#191F1D]">
                  <button
                    type="button"
                    onClick={() => setLayout('roster')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      layout === 'roster' ? 'bg-teal-700 text-white' : 'text-[#5C6964] dark:text-[#96A49F]'
                    }`}
                  >
                    {t.pdf.rosterTab}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout('dossiers')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      layout === 'dossiers' ? 'bg-teal-700 text-white' : 'text-[#5C6964] dark:text-[#96A49F]'
                    }`}
                  >
                    {t.pdf.dossiersTab}
                  </button>
                </div>
              )}

              {(mode === 'single' || layout === 'dossiers') && (
                <>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={includePhotos}
                      onChange={(e) => setIncludePhotos(e.target.checked)}
                      className="accent-teal-700"
                    />
                    {t.pdf.photos}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={includeQuestions}
                      onChange={(e) => setIncludeQuestions(e.target.checked)}
                      className="accent-teal-700"
                    />
                    {t.pdf.questions}
                  </label>
                  {includeQuestions && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[#6B7974]">
                      <input
                        type="checkbox"
                        checked={answeredOnly}
                        onChange={(e) => setAnsweredOnly(e.target.checked)}
                        className="accent-teal-700"
                      />
                      {t.pdf.answeredOnly}
                    </label>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={includeCourse}
                      onChange={(e) => setIncludeCourse(e.target.checked)}
                      className="accent-teal-700"
                    />
                    {t.pdf.course}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={includeFoodPlan}
                      onChange={(e) => setIncludeFoodPlan(e.target.checked)}
                      className="accent-teal-700"
                    />
                    {t.pdf.foodPlan}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={includeNotes}
                      onChange={(e) => setIncludeNotes(e.target.checked)}
                      className="accent-teal-700"
                    />
                    {t.pdf.notesCheckins}
                  </label>
                </>
              )}
            </div>

            <button
              type="button"
              disabled={mode === 'multi' && layout === 'dossiers' && loadingBulk}
              onClick={handlePrintPdf}
              className="btn-primary btn-sm"
            >
              {mode === 'single' ? <FileDown className="h-3.5 w-3.5" /> : <Printer className="h-3.5 w-3.5" />}
              {t.pdf.savePdfPrint}
            </button>
          </div>

          <div className="max-h-[64vh] overflow-y-auto rounded-2xl border border-[#DCE1DA] bg-white shadow-inner">
            <PreviewDocument />
          </div>
        </div>
      </Modal>

      {createPortal(
        <div className="print-sheet hidden print:block">
          <PreviewDocument />
        </div>,
        document.body,
      )}
    </>
  );
};
