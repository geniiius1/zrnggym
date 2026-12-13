import React from 'react';
import { createPortal } from 'react-dom';
import { ClipboardCopy, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateGoal, translateLevel, translateMuscle } from '../i18n/translations';
import type { PlayerCourse, PlayerFoodPlan, PlayerSummary } from '../types';
import {
  formatCourseForSocialMedia,
  formatDateShort,
  formatFoodPlanForSocialMedia,
  sumFoodPlanMacros,
} from '../utils/format';
import { Modal } from './Modal';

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
    <div className="bg-white p-6 text-slate-900" dir={isKu ? 'rtl' : 'ltr'}>
      <div className="mb-5 flex items-start justify-between border-b-2 border-teal-800 pb-4">
        <div>
          <div className="text-xl font-extrabold tracking-tight text-slate-900">{gym.gymName}</div>
          <div className="text-xs text-slate-500">{gym.gymTagline}</div>
          {(gym.gymSocial || gym.gymPhone) && (
            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
              {gym.gymSocial && <span dir="ltr">{gym.gymSocial}</span>}
              {gym.gymPhone && <span dir="ltr">· {gym.gymPhone}</span>}
              {gym.gymAddress && <span>· {gym.gymAddress}</span>}
            </div>
          )}
        </div>
        <div className="text-end">
          <div className="inline-block rounded-lg bg-teal-800 px-3 py-1 text-xs font-bold text-white uppercase">
            {type === 'course'
              ? isKu
                ? 'کۆرسی ڕاهێنانی جیم'
                : 'Training Course'
              : isKu
                ? 'پرۆگرامی خۆراک'
                : 'Nutrition Food Plan'}
          </div>
          <div className="mt-1.5 text-xs text-slate-600">
            {isKu ? 'دەستپێک:' : 'Start Date:'}{' '}
            <strong>{formatDateShort(type === 'course' ? course?.start_date : foodPlan?.start_date, lang)}</strong>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-4">
        <div>
          <div className="text-slate-500">{isKu ? 'ناوی یاریزان' : 'Player Name'}</div>
          <div className="font-bold text-slate-900">{player.full_name}</div>
        </div>
        <div>
          <div className="text-slate-500">{isKu ? 'کۆد / ئامانج' : 'Code / Goal'}</div>
          <div className="font-bold text-slate-900">
            {player.player_code} · {translateGoal(player.goal, lang)}
          </div>
        </div>
        <div>
          <div className="text-slate-500">{isKu ? 'کێش و باڵا' : 'Body Metrics'}</div>
          <div className="font-bold text-slate-900" dir="ltr">
            {player.current_weight_kg ? `${player.current_weight_kg} kg` : '-'} /{' '}
            {player.height_cm ? `${player.height_cm} cm` : '-'}
          </div>
        </div>
        <div>
          <div className="text-slate-500">{isKu ? 'ڕاهێنەر' : 'Coach'}</div>
          <div className="font-bold text-slate-900">
            {(type === 'course' ? course?.created_by_name : foodPlan?.created_by_name) ||
              player.assigned_coach_name ||
              (isKu ? 'ڕاهێنەری سەرەکی' : 'Head Coach')}
          </div>
        </div>
      </div>

      {type === 'course' && course && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-extrabold text-slate-900">{course.title}</h3>
            <span className="text-xs font-semibold text-slate-600">
              {course.days_per_week} {isKu ? 'ڕۆژ/هەفتە' : 'Days/Week'} · {translateLevel(course.level, lang)} ·{' '}
              {course.duration_weeks} {isKu ? 'هەفتە' : 'Weeks'}
            </span>
          </div>

          {course.days.map((day) => (
            <div key={day.dayNumber} className="print-break-inside-avoid rounded-xl border border-slate-300">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-3.5 py-2">
                <div className="text-xs font-bold text-slate-900">{day.title}</div>
                {day.focus && <div className="text-[11px] font-medium text-slate-600">{day.focus}</div>}
              </div>
              {day.warmup && (
                <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-1.5 text-[11px] text-slate-600">
                  <strong>{isKu ? 'گەرمکردن:' : 'Warm-Up:'}</strong> {day.warmup}
                </div>
              )}
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                    <th className="px-3.5 py-1.5">#</th>
                    <th className="px-3 py-1.5">{isKu ? 'ڕاهێنان' : 'Exercise'}</th>
                    <th className="px-3 py-1.5">{isKu ? 'سێت' : 'Sets'}</th>
                    <th className="px-3 py-1.5">{isKu ? 'دووبارە' : 'Reps'}</th>
                    <th className="px-3 py-1.5">{isKu ? 'پشوو' : 'Rest'}</th>
                    <th className="px-3 py-1.5">{isKu ? 'تێبینی' : 'Notes'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {day.exercises.map((ex, i) => (
                    <tr key={i}>
                      <td className="px-3.5 py-2 text-slate-400">{i + 1}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900">
                        {ex.name}
                        <span className="ms-1.5 text-[10px] font-normal text-slate-500">
                          ({translateMuscle(ex.muscleGroup, lang)})
                        </span>
                      </td>
                      <td className="font-mono-num px-3 py-2 font-bold">{ex.sets}</td>
                      <td className="font-mono-num px-3 py-2 font-bold">{ex.reps}</td>
                      <td className="font-mono-num px-3 py-2">{ex.rest}</td>
                      <td className="px-3 py-2 text-[11px] text-slate-600">
                        {[
                          ex.tempo ? `${isKu ? 'خێرایی' : 'Tempo'} ${ex.tempo}` : '',
                          ex.notes,
                        ]
                          .filter(Boolean)
                          .join(' · ') || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          {(course.cardio_notes || course.coach_notes) && (
            <div className="print-break-inside-avoid space-y-2 rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-xs">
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
                <h3 className="text-base font-extrabold text-slate-900">{foodPlan.title}</h3>
                <span className="text-xs font-semibold text-slate-600">
                  {isKu ? `ئاو: ${foodPlan.water_liters} لیتر / ڕۆژ` : `Water: ${foodPlan.water_liters} Liters / day`}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 rounded-xl border border-slate-300 bg-slate-50 p-3 text-center text-xs">
                <div>
                  <div className="text-slate-500">{isKu ? 'کالۆری' : 'Calories'}</div>
                  <div className="font-mono-num text-sm font-extrabold">{totals.calories} kcal</div>
                </div>
                <div>
                  <div className="text-slate-500">{isKu ? 'پرۆتین' : 'Protein'}</div>
                  <div className="font-mono-num text-sm font-extrabold">{totals.protein}g</div>
                </div>
                <div>
                  <div className="text-slate-500">{isKu ? 'کارب' : 'Carbs'}</div>
                  <div className="font-mono-num text-sm font-extrabold">{totals.carbs}g</div>
                </div>
                <div>
                  <div className="text-slate-500">{isKu ? 'چەوری' : 'Fats'}</div>
                  <div className="font-mono-num text-sm font-extrabold">{totals.fats}g</div>
                </div>
              </div>

              {foodPlan.meals.map((meal) => (
                <div key={meal.mealNumber} className="print-break-inside-avoid rounded-xl border border-slate-300">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100 px-3.5 py-2">
                    <div className="text-xs font-bold text-slate-900">{meal.name}</div>
                    {meal.timeHint && <div className="text-[11px] font-medium text-slate-600">{meal.timeHint}</div>}
                  </div>
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase">
                        <th className="px-3.5 py-1.5">{isKu ? 'خواردن' : 'Food Item'}</th>
                        <th className="px-3 py-1.5">{isKu ? 'بڕ' : 'Portion'}</th>
                        <th className="px-3 py-1.5 text-end">{isKu ? 'کالۆری' : 'Kcal'}</th>
                        <th className="px-3 py-1.5 text-end">{isKu ? 'پ / ک / چ (گ)' : 'P / C / F (g)'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {meal.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-3.5 py-2 font-semibold text-slate-900">{item.foodName}</td>
                          <td className="px-3 py-2 text-slate-700">{item.quantityLabel}</td>
                          <td className="font-mono-num px-3 py-2 text-end font-semibold">{Math.round(item.calories)}</td>
                          <td className="font-mono-num px-3 py-2 text-end text-[11px] text-slate-600">
                            {Math.round(item.protein)} / {Math.round(item.carbs)} / {Math.round(item.fats)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {meal.notes && (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-3.5 py-1.5 text-[11px] text-slate-600">
                      <strong>{isKu ? 'تێبینی:' : 'Note:'}</strong> {meal.notes}
                    </div>
                  )}
                </div>
              ))}

              {(foodPlan.supplements || foodPlan.coach_notes) && (
                <div className="print-break-inside-avoid space-y-2 rounded-xl border border-slate-300 bg-slate-50 p-3.5 text-xs">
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
          <div className="overflow-hidden rounded-2xl border border-[#DCE1DA] shadow-inner">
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
