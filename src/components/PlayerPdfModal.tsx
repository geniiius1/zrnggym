import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, Printer } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { translateGender, translateGoal, translateNoteCategory, translatePose, translateStatus } from '../i18n/translations';
import type { PlayerDetailResponse, PlayerSummary } from '../types';
import { calcBmi, calcMacroEstimate, formatDateShort, sumFoodPlanMacros } from '../utils/format';
import { Modal } from './Modal';
import { PlayerAvatar } from './PlayerAvatar';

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
    <div className="mb-5 flex items-start justify-between border-b-2 border-teal-800 pb-3.5">
      <div>
        <div className="text-xl font-extrabold tracking-tight text-slate-900">{gym.gymName}</div>
        {gym.gymTagline && <div className="text-xs text-slate-500">{gym.gymTagline}</div>}
        {(gym.gymSocial || gym.gymPhone || gym.gymAddress) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
            {gym.gymSocial && <span dir="ltr">{gym.gymSocial}</span>}
            {gym.gymPhone && <span dir="ltr">· {gym.gymPhone}</span>}
            {gym.gymAddress && <span>· {gym.gymAddress}</span>}
          </div>
        )}
      </div>
      <div className="text-end">
        <div className="inline-block rounded-lg bg-teal-800 px-2.5 py-1 text-[11px] font-bold text-white uppercase">
          {badgeText}
        </div>
        <div className="mt-1 text-[11px] text-slate-500">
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

    const bmi = calcBmi(player.current_weight_kg, player.height_cm);
    const macros = calcMacroEstimate(player);
    const activeCourse = courses.find((c) => c.is_active === 1) || courses[0] || null;
    const activeFood = foodPlans.find((f) => f.is_active === 1) || foodPlans[0] || null;
    const visibleAnswers = answeredOnly ? localizedAnswers.filter((a) => a.answer.trim().length > 0) : localizedAnswers;

    return (
      <div key={player.id} className={index > 0 ? 'print-page-break pt-2' : ''}>
        {renderBrandHeader(`${isKu ? 'پرۆفایلی یاریزان' : 'Player Profile'} · ${player.player_code}`)}

        {/* Identity & Metrics Summary */}
        <div className="print-break-inside-avoid mb-4 rounded-xl border border-slate-300 bg-slate-50 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-3">
              <PlayerAvatar
                playerId={player.id}
                name={player.full_name}
                avatarFilename={player.avatar_filename}
                photoId={photos[0]?.id}
                size="md"
              />
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">{player.full_name}</h2>
                <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-600">
                  <span>{player.social_platform}</span>
                  {player.social_handle && <span dir="ltr">({player.social_handle})</span>}
                  {player.phone && <span dir="ltr">· {player.phone}</span>}
                  <span>· {formatDateShort(player.joined_at, lang)}</span>
                </div>
              </div>
            </div>
            <div className="text-end text-xs">
              <span className="inline-block rounded-full border border-slate-300 bg-white px-2.5 py-0.5 font-bold text-slate-800">
                {translateStatus(player.status, lang)} · {translateGoal(player.goal, lang)}
              </span>
              <div className="mt-1 text-[11px] text-slate-500">
                {isKu ? 'ڕاهێنەر:' : 'Coach:'} {player.assigned_coach_name || '-'}
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
            <div>
              <div className="text-[10px] text-slate-500 uppercase">{isKu ? 'تەمەن / ڕەگەز' : 'Age / Gender'}</div>
              <div className="font-bold text-slate-900">
                {player.age ?? '-'} / {translateGender(player.gender, lang)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">{isKu ? 'باڵا' : 'Height'}</div>
              <div className="font-mono-num font-bold text-slate-900">
                {player.height_cm ? `${player.height_cm} cm` : '-'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">{isKu ? 'دەستپێک · ئێستا' : 'Start → Current'}</div>
              <div className="font-mono-num font-bold text-slate-900" dir="ltr">
                {player.start_weight_kg ?? '-'} → {player.current_weight_kg ?? '-'} kg
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">{isKu ? 'ئامانج' : 'Target Wt'}</div>
              <div className="font-mono-num font-bold text-slate-900">
                {player.target_weight_kg ? `${player.target_weight_kg} kg` : '-'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">BMI / BF%</div>
              <div className="font-mono-num font-bold text-slate-900">
                {bmi ? bmi.value : '-'} / {player.body_fat_pct ? `${player.body_fat_pct}%` : '-'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase">
                {isKu ? 'کالۆری ڕۆژانە / ئامانج' : 'TDEE / Target'}
              </div>
              <div className="font-mono-num font-bold text-teal-700">
                {macros.tdee} / {macros.targetCalories}
              </div>
            </div>
          </div>

          {player.medical_alert && (
            <div className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
              <strong>{t.players.medicalAlert}</strong> {player.medical_alert}
            </div>
          )}

          {player.coach_summary && (
            <div className="mt-2.5 text-xs text-slate-700">
              <strong>{t.players.overview.coachOverview}:</strong> {player.coach_summary}
            </div>
          )}
        </div>

        {/* Body Photos */}
        {includePhotos && photos.length > 0 && (
          <div className="print-break-inside-avoid mb-4">
            <h3 className="mb-2 border-b border-slate-200 pb-1 text-xs font-extrabold tracking-wider text-slate-700 uppercase">
              {isKu ? `وێنەکانی لەش (${photos.length})` : `Body Check-In Photos (${photos.length})`}
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {photos.map((ph) => (
                <div key={ph.id} className="overflow-hidden rounded-lg border border-slate-300 bg-slate-950">
                  <img
                    src={`/api/players/${player.id}/photos/${ph.id}/file`}
                    alt={`${player.full_name} ${ph.pose}`}
                    className="h-44 w-full object-contain"
                  />
                  <div className="bg-white px-2.5 py-1.5 text-[10px] text-slate-700">
                    <div className="flex justify-between font-bold">
                      <span>{translatePose(ph.pose, lang)}</span>
                      <span>{ph.weight_kg ? `${ph.weight_kg} kg` : ''}</span>
                    </div>
                    <div className="text-slate-500">{formatDateShort(ph.taken_date, lang)}</div>
                    {ph.notes && <div className="mt-0.5 truncate text-slate-600">{ph.notes}</div>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 25 Intake Questions */}
        {includeQuestions && visibleAnswers.length > 0 && (
          <div className="mb-4">
            <h3 className="mb-2 border-b border-slate-200 pb-1 text-xs font-extrabold tracking-wider text-slate-700 uppercase">
              {isKu
                ? `٢٥ پرسیار و وەڵام (${localizedAnswers.filter((a) => a.answer.trim()).length}/٢٥)`
                : `25 Intake Questions & Answers (${localizedAnswers.filter((a) => a.answer.trim()).length}/25)`}
            </h3>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {visibleAnswers.map((a) => (
                <div
                  key={a.question_number}
                  className={`print-break-inside-avoid rounded-lg border px-2.5 py-1.5 text-[11px] ${
                    a.is_flagged ? 'border-rose-300 bg-rose-50/70' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="font-bold text-slate-800">
                    {isKu ? `${a.question_number}.` : `Q${a.question_number}.`} {a.label}
                  </div>
                  <div className="mt-0.5 whitespace-pre-wrap text-slate-600">
                    {a.answer.trim() || <span className="text-slate-400 italic">-</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Active GYM Course */}
        {includeCourse && activeCourse && (
          <div className="mb-4 space-y-2">
            <h3 className="border-b border-slate-200 pb-1 text-xs font-extrabold tracking-wider text-slate-700 uppercase">
              {t.players.overview.activeCourse} · {activeCourse.title} ({activeCourse.days_per_week} {isKu ? 'ڕۆژ' : 'd'})
            </h3>
            {activeCourse.days.map((day) => (
              <div key={day.dayNumber} className="print-break-inside-avoid rounded-lg border border-slate-300">
                <div className="bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-900">{day.title}</div>
                <table className="w-full text-start text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                      <th className="px-3 py-1">{isKu ? 'ڕاهێنان' : 'Exercise'}</th>
                      <th className="px-2 py-1">{isKu ? 'سێت' : 'Sets'}</th>
                      <th className="px-2 py-1">{isKu ? 'دووبارە' : 'Reps'}</th>
                      <th className="px-2 py-1">{isKu ? 'پشوو' : 'Rest'}</th>
                      <th className="px-2 py-1">{isKu ? 'تێبینی' : 'Notes'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {day.exercises.map((ex, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1 font-semibold">{ex.name}</td>
                        <td className="font-mono-num px-2 py-1">{ex.sets}</td>
                        <td className="font-mono-num px-2 py-1">{ex.reps}</td>
                        <td className="font-mono-num px-2 py-1">{ex.rest}</td>
                        <td className="px-2 py-1 text-slate-600">{ex.notes || '-'}</td>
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
              <div className="mb-4 space-y-2">
                <h3 className="border-b border-slate-200 pb-1 text-xs font-extrabold tracking-wider text-slate-700 uppercase">
                  {t.players.overview.activeFood} · {activeFood.title} ({totals.calories}{' '}
                  {isKu ? 'کالۆری' : 'kcal'} · {totals.protein}
                  {isKu ? 'پ' : 'P'} / {totals.carbs}
                  {isKu ? 'ک' : 'C'} / {totals.fats}
                  {isKu ? 'چ' : 'F'})
                </h3>
                {activeFood.meals.map((meal) => (
                  <div key={meal.mealNumber} className="print-break-inside-avoid rounded-lg border border-slate-300">
                    <div className="flex justify-between bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-900">
                      <span>{meal.name}</span>
                      {meal.timeHint && <span className="font-normal text-slate-600">{meal.timeHint}</span>}
                    </div>
                    <table className="w-full text-start text-[11px]">
                      <tbody className="divide-y divide-slate-100">
                        {meal.items.map((it, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-1 font-semibold">{it.foodName}</td>
                            <td className="px-2 py-1 text-slate-600">{it.quantityLabel}</td>
                            <td className="font-mono-num px-3 py-1 text-end">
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

        {/* Notes & Check-ins */}
        {includeNotes && (notes.length > 0 || checkins.length > 0) && (
          <div className="print-break-inside-avoid grid grid-cols-1 gap-3 sm:grid-cols-2">
            {notes.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="mb-1.5 text-[11px] font-extrabold text-slate-700 uppercase">
                  {isKu ? `تێبینییەکان (${notes.length})` : `Coach Notes (${notes.length})`}
                </div>
                <div className="space-y-1.5 text-[11px]">
                  {notes.map((n) => (
                    <div key={n.id} className="border-b border-slate-100 pb-1 last:border-b-0">
                      <span className="font-bold">
                        [{translateNoteCategory(n.category, lang)}] {n.title ? `${n.title}: ` : ''}
                      </span>
                      <span className="text-slate-700">{n.content}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {checkins.length > 0 && (
              <div className="rounded-lg border border-slate-200 p-3">
                <div className="mb-1.5 text-[11px] font-extrabold text-slate-700 uppercase">
                  {isKu ? `مێژووی پێوانەکان (${checkins.length})` : `Measurement Check-Ins (${checkins.length})`}
                </div>
                <table className="w-full text-start text-[11px]">
                  <thead>
                    <tr className="text-[10px] text-slate-500">
                      <th>{isKu ? 'ڕێکەوت' : 'Date'}</th>
                      <th>{isKu ? 'کێش' : 'Weight'}</th>
                      <th>{isKu ? 'کەمەر' : 'Waist'}</th>
                      <th>BF%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {checkins.map((c) => (
                      <tr key={c.id}>
                        <td className="py-0.5">{formatDateShort(c.checkin_date, lang)}</td>
                        <td className="font-mono-num font-bold">{c.weight_kg ? `${c.weight_kg}kg` : '-'}</td>
                        <td className="font-mono-num">{c.waist_cm ? `${c.waist_cm}cm` : '-'}</td>
                        <td className="font-mono-num">{c.body_fat_pct ? `${c.body_fat_pct}%` : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderRosterTable = (players: PlayerSummary[]) => (
    <div>
      {renderBrandHeader(isKu ? `خشتەی گشتی یاریزانان (${players.length})` : `Players Roster Report (${players.length})`)}
      <table className="w-full border-collapse text-start text-[11px]">
        <thead>
          <tr className="border-b-2 border-slate-800 bg-slate-100 text-[10px] text-slate-700 uppercase">
            <th className="px-2.5 py-2">{isKu ? 'کۆد' : 'Code'}</th>
            <th className="px-2.5 py-2">{t.players.colPlayer}</th>
            <th className="px-2.5 py-2">{t.players.colSource}</th>
            <th className="px-2.5 py-2">{t.players.colMetrics}</th>
            <th className="px-2.5 py-2">{t.players.colGoalStatus}</th>
            <th className="px-2.5 py-2">{t.players.colIntakePhotos}</th>
            <th className="px-2.5 py-2">{t.players.colPlans}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {players.map((p) => {
            const bmi = calcBmi(p.current_weight_kg, p.height_cm);
            return (
              <tr key={p.id} className="print-break-inside-avoid">
                <td className="font-mono-num px-2.5 py-2 font-bold text-slate-700">{p.player_code}</td>
                <td className="px-2.5 py-2">
                  <div className="font-bold text-slate-900">{p.full_name}</div>
                  <div className="text-[10px] text-slate-500">
                    {translateGender(p.gender, lang)} {p.age ? `· ${p.age}` : ''} · {p.assigned_coach_name || '-'}
                  </div>
                </td>
                <td className="px-2.5 py-2">
                  <div className="font-semibold">{p.social_platform}</div>
                  <div className="text-[10px] text-slate-500" dir="ltr">
                    {p.social_handle || p.phone || '-'}
                  </div>
                </td>
                <td className="font-mono-num px-2.5 py-2" dir="ltr">
                  <div>
                    {p.current_weight_kg ?? '-'} kg / {p.height_cm ?? '-'} cm
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {isKu ? 'ئامانج:' : 'Target:'} {p.target_weight_kg ?? '-'} kg {bmi ? `· BMI ${bmi.value}` : ''}
                  </div>
                </td>
                <td className="px-2.5 py-2">
                  <div className="font-semibold text-slate-900">{translateGoal(p.goal, lang)}</div>
                  <div className="text-[10px] text-slate-500">{translateStatus(p.status, lang)}</div>
                </td>
                <td className="font-mono-num px-2.5 py-2">
                  <div>{p.answered_count || 0}/25</div>
                  <div className="text-[10px] text-slate-500">
                    {p.photos_count || 0} {isKu ? 'وێنە' : 'photos'}
                  </div>
                </td>
                <td className="px-2.5 py-2 text-[10px]">
                  <div className="truncate font-semibold">{p.active_course_title || '-'}</div>
                  <div className="truncate text-slate-500">{p.active_food_plan_title || '-'}</div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const PreviewDocument = () => (
    <div className="bg-white p-6 text-slate-900" dir={isKu ? 'rtl' : 'ltr'}>
      {mode === 'single' ? (
        renderPlayerDossier(props.detail, 0)
      ) : layout === 'roster' ? (
        renderRosterTable(props.players)
      ) : loadingBulk ? (
        <div className="py-12 text-center text-sm text-slate-500">...</div>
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
                    <input type="checkbox" checked={includePhotos} onChange={(e) => setIncludePhotos(e.target.checked)} className="accent-teal-700" />
                    {t.pdf.photos}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={includeQuestions} onChange={(e) => setIncludeQuestions(e.target.checked)} className="accent-teal-700" />
                    {t.pdf.questions}
                  </label>
                  {includeQuestions && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[#6B7974]">
                      <input type="checkbox" checked={answeredOnly} onChange={(e) => setAnsweredOnly(e.target.checked)} className="accent-teal-700" />
                      {t.pdf.answeredOnly}
                    </label>
                  )}
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={includeCourse} onChange={(e) => setIncludeCourse(e.target.checked)} className="accent-teal-700" />
                    {t.pdf.course}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={includeFoodPlan} onChange={(e) => setIncludeFoodPlan(e.target.checked)} className="accent-teal-700" />
                    {t.pdf.foodPlan}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input type="checkbox" checked={includeNotes} onChange={(e) => setIncludeNotes(e.target.checked)} className="accent-teal-700" />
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
              {mode === 'single' ? <FileDown className="h-4 w-4" /> : <Printer className="h-4 w-4" />}
              {t.pdf.savePdfPrint}
            </button>
          </div>

          <div className="max-h-[64vh] overflow-y-auto rounded-2xl border border-[#DCE1DA] shadow-inner">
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
