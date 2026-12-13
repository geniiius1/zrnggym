import React from 'react';
import { createPortal } from 'react-dom';
import { ClipboardCopy, Dumbbell, Printer, Utensils } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateLevel, translateMuscle } from '../i18n/translations';
import type { PlayerCourse, PlayerFoodPlan, PlayerSummary } from '../types';
import {
  formatCourseForSocialMedia,
  formatDateShort,
  formatFoodPlanForSocialMedia,
  sumFoodPlanMacros,
} from '../utils/format';
import { Modal } from './Modal';
import { GoalBadge } from './StatusBadge';

interface PrintPlanModalProps {
  open: boolean;
  onClose: () => void;
  player: PlayerSummary;
  type: 'course' | 'food';
  course?: PlayerCourse | null;
  foodPlan?: PlayerFoodPlan | null;
}

export const PrintPlanModal: React.FC<PrintPlanModalProps> = ({
  open,
  onClose,
  player,
  type,
  course,
  foodPlan,
}) => {
  const { gym, lang, notify } = useAuth();
  const isKu = lang === 'ku';

  if (!open) return null;
  if (type === 'course' && !course) return null;
  if (type === 'food' && !foodPlan) return null;

  const handleCopyText = async () => {
    try {
      const txt =
        type === 'course' && course
          ? formatCourseForSocialMedia(gym.gymName, player.full_name, course, lang)
          : foodPlan
            ? formatFoodPlanForSocialMedia(gym.gymName, player.full_name, foodPlan, lang)
            : '';
      await navigator.clipboard.writeText(txt);
      notify(
        isKu
          ? 'پرۆگرام کۆپی کرا! ئامادەیە بۆ ناردن لە واتسئەپ یان ئینستاگرام.'
          : 'Formatted plan copied! Ready to send on WhatsApp or Instagram.',
        'success',
      );
    } catch {
      notify('Could not access clipboard.', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const SheetContent = () => (
    <div className="pdf-light-sheet bg-white p-5 text-[#17201D] print:p-0" dir={isKu ? 'rtl' : 'ltr'}>
      <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-[#DCE1DA] bg-[#F7F9F6] px-5 py-4 print-break-inside-avoid">
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0F6D66] text-teal-50">
            {type === 'course' ? (
              <Dumbbell className="h-5 w-5 stroke-[2.2]" />
            ) : (
              <Utensils className="h-5 w-5 stroke-[2.2]" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-lg font-extrabold tracking-tight text-[#17201D]">{gym.gymName}</div>
            <div className="text-xs font-medium text-[#5C6964]">{gym.gymTagline}</div>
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
          <span className="inline-block rounded-xl bg-[#0F6D66] px-3 py-1 text-xs font-bold text-white">
            {type === 'course'
              ? isKu
                ? 'کۆرسی ڕاهێنانی جیم'
                : 'Training Course'
              : isKu
                ? 'پرۆگرامی خۆراک'
                : 'Nutrition Food Plan'}
          </span>
          <div className="mt-1.5 text-xs text-[#6B7974]">
            {isKu ? 'دەستپێک:' : 'Start Date:'}{' '}
            <strong className="text-[#17201D]">
              {formatDateShort(type === 'course' ? course?.start_date : foodPlan?.start_date, lang)}
            </strong>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 rounded-2xl border border-[#DCE1DA] bg-white p-4 text-xs sm:grid-cols-4 print-break-inside-avoid">
        <div>
          <div className="text-[#6B7974]">{isKu ? 'ناوی یاریزان' : 'Player Name'}</div>
          <div className="mt-0.5 font-bold text-[#17201D]">{player.full_name}</div>
        </div>
        <div>
          <div className="text-[#6B7974]">{isKu ? 'کۆد · ئامانج' : 'Code · Goal'}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-bold text-[#17201D]">
            <span className="font-mono-num">{player.player_code}</span>
            <GoalBadge goal={player.goal} forceLight />
          </div>
        </div>
        <div>
          <div className="text-[#6B7974]">{isKu ? 'کێش و باڵا' : 'Body Metrics'}</div>
          <div className="font-mono-num mt-0.5 font-bold text-[#17201D]">
            <span dir="ltr" className="inline-block">
              {player.current_weight_kg ? `${player.current_weight_kg} kg` : '-'} /{' '}
              {player.height_cm ? `${player.height_cm} cm` : '-'}
            </span>
          </div>
        </div>
        <div>
          <div className="text-[#6B7974]">{isKu ? 'ڕاهێنەر' : 'Coach'}</div>
          <div className="mt-0.5 font-bold text-[#17201D]">
            {(type === 'course' ? course?.created_by_name : foodPlan?.created_by_name) ||
              player.assigned_coach_name ||
              (isKu ? 'ڕاهێنەری سەرەکی' : 'Head Coach')}
          </div>
        </div>
      </div>

      {type === 'course' && course && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-[#17201D]">
              <span dir="auto">{course.title}</span>
            </h3>
            <span className="text-xs font-semibold text-[#5C6964]">
              {course.days_per_week} {isKu ? 'ڕۆژ/هەفتە' : 'Days/Week'} · {translateLevel(course.level, lang)} ·{' '}
              {course.duration_weeks} {isKu ? 'هەفتە' : 'Weeks'}
            </span>
          </div>

          {course.days.map((day) => (
            <div
              key={day.dayNumber}
              className="print-break-inside-avoid overflow-hidden rounded-2xl border border-[#DCE1DA] bg-white"
            >
              <div className="flex items-center justify-between border-b border-[#EAECE8] bg-[#F7F9F6] px-4 py-2.5">
                <div className="text-xs font-bold text-[#17201D]">
                  <span dir="auto">{day.title}</span>
                </div>
                {day.focus && (
                  <div className="text-[11px] font-medium text-[#6B7974]">
                    <span dir="auto">{day.focus}</span>
                  </div>
                )}
              </div>
              {day.warmup && (
                <div className="border-b border-[#F0F2EE] bg-[#FAFBF9] px-4 py-1.5 text-[11px] text-[#5C6964]">
                  <strong>{isKu ? 'گەرمکردن:' : 'Warm-Up:'}</strong> <span dir="auto">{day.warmup}</span>
                </div>
              )}
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-[#EAECE8] text-[10px] text-[#6B7974] uppercase">
                    <th className="px-4 py-2">#</th>
                    <th className="px-3 py-2">{isKu ? 'ڕاهێنان' : 'Exercise'}</th>
                    <th className="px-3 py-2">{isKu ? 'سێت' : 'Sets'}</th>
                    <th className="px-3 py-2">{isKu ? 'دووبارە' : 'Reps'}</th>
                    <th className="px-3 py-2">{isKu ? 'پشوو' : 'Rest'}</th>
                    <th className="px-3 py-2">{isKu ? 'تێبینی' : 'Notes'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2EE]">
                  {day.exercises.map((ex, i) => (
                    <tr key={i}>
                      <td className="font-mono-num px-4 py-2 text-[#8B9893]">{i + 1}</td>
                      <td className="px-3 py-2 font-semibold text-[#17201D]">
                        <span dir="auto">{ex.name}</span>
                        <span className="ms-1.5 text-[10px] font-normal text-[#7D8A85]">
                          ({translateMuscle(ex.muscleGroup, lang)})
                        </span>
                      </td>
                      <td className="font-mono-num px-3 py-2 font-bold">{ex.sets}</td>
                      <td className="font-mono-num px-3 py-2 font-bold">{ex.reps}</td>
                      <td className="font-mono-num px-3 py-2">{ex.rest}</td>
                      <td className="px-3 py-2 text-[11px] text-[#5C6964]">
                        <span dir="auto">
                          {[ex.tempo ? `${isKu ? 'خێرایی' : 'Tempo'} ${ex.tempo}` : '', ex.notes]
                            .filter(Boolean)
                            .join(' · ') || '-'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          {(course.cardio_notes || course.coach_notes) && (
            <div className="print-break-inside-avoid space-y-2 rounded-2xl border border-[#DCE1DA] bg-[#F7F9F6] p-4 text-xs">
              {course.cardio_notes && (
                <div>
                  <strong>{isKu ? 'کاردیۆ و هەنگاو:' : 'Cardio & Daily Steps:'}</strong> {course.cardio_notes}
                </div>
              )}
              {course.coach_notes && (
                <div>
                  <strong>{isKu ? 'تێبینی ڕاهێنەر:' : 'Coach Notes:'}</strong> {course.coach_notes}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {type === 'food' &&
        foodPlan &&
        (() => {
          const totals = sumFoodPlanMacros(foodPlan.meals);
          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#17201D]">
                  <span dir="auto">{foodPlan.title}</span>
                </h3>
                <span className="text-xs font-semibold text-[#5C6964]">
                  {isKu ? `ئاو: ${foodPlan.water_liters} لیتر / ڕۆژ` : `Water: ${foodPlan.water_liters} Liters / day`}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2.5 rounded-2xl border border-[#E4E8E2] bg-[#F7F9F6] p-3.5 text-center text-xs">
                <div>
                  <div className="text-[#6B7974]">{isKu ? 'کالۆری' : 'Calories'}</div>
                  <div className="font-mono-num text-sm font-extrabold text-[#0F6D66]" dir="ltr">
                    {totals.calories} kcal
                  </div>
                </div>
                <div>
                  <div className="text-[#6B7974]">{isKu ? 'پرۆتین' : 'Protein'}</div>
                  <div className="font-mono-num text-sm font-extrabold text-[#17201D]">
                    {totals.protein}
                    {isKu ? 'گ' : 'g'}
                  </div>
                </div>
                <div>
                  <div className="text-[#6B7974]">{isKu ? 'کارب' : 'Carbs'}</div>
                  <div className="font-mono-num text-sm font-extrabold text-[#17201D]">
                    {totals.carbs}
                    {isKu ? 'گ' : 'g'}
                  </div>
                </div>
                <div>
                  <div className="text-[#6B7974]">{isKu ? 'چەوری' : 'Fats'}</div>
                  <div className="font-mono-num text-sm font-extrabold text-[#17201D]">
                    {totals.fats}
                    {isKu ? 'گ' : 'g'}
                  </div>
                </div>
              </div>

              {foodPlan.meals.map((meal) => (
                <div
                  key={meal.mealNumber}
                  className="print-break-inside-avoid overflow-hidden rounded-2xl border border-[#DCE1DA] bg-white"
                >
                  <div className="flex items-center justify-between border-b border-[#EAECE8] bg-[#F7F9F6] px-4 py-2.5">
                    <div className="text-xs font-bold text-[#17201D]">
                      <span dir="auto">{meal.name}</span>
                    </div>
                    {meal.timeHint && (
                      <div dir="ltr" className="text-[11px] font-medium text-[#6B7974]">
                        {meal.timeHint}
                      </div>
                    )}
                  </div>
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-[#EAECE8] text-[10px] text-[#6B7974] uppercase">
                        <th className="px-4 py-2">{isKu ? 'خواردن' : 'Food Item'}</th>
                        <th className="px-3 py-2">{isKu ? 'بڕ' : 'Portion'}</th>
                        <th className="px-3 py-2 text-end">{isKu ? 'کالۆری' : 'Kcal'}</th>
                        <th className="px-3 py-2 text-end">{isKu ? 'پ / ک / چ (گ)' : 'P / C / F (g)'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F2EE]">
                      {meal.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 font-semibold text-[#17201D]">
                            <span dir="auto">{item.foodName}</span>
                          </td>
                          <td className="px-3 py-2 text-[#47544F]">
                            <span dir="auto">{item.quantityLabel}</span>
                          </td>
                          <td className="font-mono-num px-3 py-2 text-end font-semibold text-[#0F6D66]">
                            {Math.round(item.calories)}
                          </td>
                          <td className="font-mono-num px-3 py-2 text-end text-[11px] text-[#5C6964]">
                            {Math.round(item.protein)} / {Math.round(item.carbs)} / {Math.round(item.fats)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {meal.notes && (
                    <div className="border-t border-[#F0F2EE] bg-[#FAFBF9] px-4 py-1.5 text-[11px] text-[#5C6964]">
                      <strong>{isKu ? 'تێبینی:' : 'Note:'}</strong> {meal.notes}
                    </div>
                  )}
                </div>
              ))}

              {(foodPlan.supplements || foodPlan.coach_notes) && (
                <div className="print-break-inside-avoid space-y-2 rounded-2xl border border-[#DCE1DA] bg-[#F7F9F6] p-4 text-xs">
                  {foodPlan.supplements && (
                    <div>
                      <strong>{isKu ? 'تەواوکەرەکان:' : 'Supplements:'}</strong> {foodPlan.supplements}
                    </div>
                  )}
                  {foodPlan.coach_notes && (
                    <div>
                      <strong>{isKu ? 'تێبینی خۆراک:' : 'Coach Nutrition Notes:'}</strong> {foodPlan.coach_notes}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={
          type === 'course'
            ? isKu
              ? 'دەرکردن / پرینتی کۆرسی ڕاهێنان'
              : 'Export / Print Training Course'
            : isKu
              ? 'دەرکردن / پرینتی پرۆگرامی خۆراک'
              : 'Export / Print Food Plan'
        }
        subtitle={
          isKu
            ? 'وەک PDF پاشەکەوت بکە یان کۆپی بکە بۆ ناردن لە واتسئەپ و ئینستاگرام.'
            : 'Print to PDF or copy formatted message to send back to the customer on WhatsApp / Instagram.'
        }
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={handleCopyText} className="btn-secondary btn-sm">
              <ClipboardCopy className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              {isKu ? 'کۆپیکردن بۆ واتسئەپ / ئینستاگرام' : 'Copy for WhatsApp / Instagram'}
            </button>
            <button type="button" onClick={handlePrint} className="btn-primary btn-sm">
              <Printer className="h-3.5 w-3.5" />
              {isKu ? 'پرینت / پاشەکەوت وەک PDF' : 'Print / Save PDF'}
            </button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-[#DCE1DA] bg-white shadow-inner">
            <SheetContent />
          </div>
        </div>
      </Modal>
      {createPortal(
        <div className="print-sheet hidden print:block">
          <SheetContent />
        </div>,
        document.body,
      )}
    </>
  );
};
