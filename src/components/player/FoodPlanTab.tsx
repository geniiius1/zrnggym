import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Plus, Printer, Save, Sparkles, Trash2, Utensils } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type {
  FoodLibraryItem,
  FoodPlanMeal,
  FoodPlanTemplate,
  PlayerFoodPlan,
  PlayerSummary,
} from '../../types';
import { calcMacroEstimate, formatDateShort, sumFoodPlanMacros } from '../../utils/format';
import { FoodMealsEditor } from '../FoodMealsEditor';

const PrintPlanModal = lazy(() =>
  import('../PrintPlanModal').then((m) => ({ default: m.PrintPlanModal })),
);

interface FoodPlanTabProps {
  player: PlayerSummary;
  foodPlans: PlayerFoodPlan[];
  onUpdated: () => void;
}

export const FoodPlanTab: React.FC<FoodPlanTabProps> = ({ player, foodPlans, onUpdated }) => {
  const { lang, notify, confirmAction } = useAuth();
  const isKu = lang === 'ku';

  const [templates, setTemplates] = useState<FoodPlanTemplate[]>(() => {
    const peek = api.getPeek<{ templates: FoodPlanTemplate[] }>('/api/food-plans/templates');
    return peek?.templates || [];
  });
  const [foods, setFoods] = useState<FoodLibraryItem[]>(() => {
    const peek = api.getPeek<{ foods: FoodLibraryItem[] }>('/api/food-plans/foods');
    return peek?.foods || [];
  });
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    const peek = api.getPeek<{ templates: FoodPlanTemplate[] }>('/api/food-plans/templates');
    return peek?.templates[0] ? String(peek.templates[0].id) : '';
  });
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(
    foodPlans.find((fp) => fp.is_active === 1)?.id ?? foodPlans[0]?.id ?? null,
  );
  const [printOpen, setPrintOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState(player.goal || 'Fat Loss');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [targetCalories, setTargetCalories] = useState('2100');
  const [targetProtein, setTargetProtein] = useState('175');
  const [targetCarbs, setTargetCarbs] = useState('200');
  const [targetFats, setTargetFats] = useState('65');
  const [waterLiters, setWaterLiters] = useState('3.5');
  const [supplements, setSupplements] = useState('');
  const [coachNotes, setCoachNotes] = useState('');
  const [meals, setMeals] = useState<FoodPlanMeal[]>([]);
  const [saving, setSaving] = useState(false);

  const suggestedMacros = useMemo(() => calcMacroEstimate(player), [player]);
  const plannedTotals = useMemo(() => sumFoodPlanMacros(meals), [meals]);

  useEffect(() => {
    Promise.all([
      api.get<{ templates: FoodPlanTemplate[] }>('/api/food-plans/templates'),
      api.get<{ foods: FoodLibraryItem[] }>('/api/food-plans/foods'),
    ])
      .then(([tRes, fRes]) => {
        setTemplates(tRes.templates);
        setFoods(fRes.foods);
        if (tRes.templates[0]) setSelectedTemplateId(String(tRes.templates[0].id));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const active =
      foodPlans.find((fp) => fp.id === selectedPlanId) || foodPlans.find((fp) => fp.is_active === 1) || foodPlans[0];
    if (active) {
      setSelectedPlanId(active.id);
      setTitle(active.title);
      setGoal(active.goal || player.goal || 'Fat Loss');
      setStartDate(active.start_date || new Date().toISOString().slice(0, 10));
      setTargetCalories(String(active.target_calories || 2100));
      setTargetProtein(String(active.target_protein || 175));
      setTargetCarbs(String(active.target_carbs || 200));
      setTargetFats(String(active.target_fats || 65));
      setWaterLiters(String(active.water_liters || 3.5));
      setSupplements(active.supplements || '');
      setCoachNotes(active.coach_notes || '');
      setMeals(active.meals || []);
    } else {
      setSelectedPlanId(null);
    }
  }, [foodPlans, player.goal, selectedPlanId]);

  const currentPlan = foodPlans.find((fp) => fp.id === selectedPlanId) || null;

  const handleAssignTemplate = async () => {
    if (!selectedTemplateId) return;
    setSaving(true);
    try {
      const res = await api.post<{ foodPlan: PlayerFoodPlan }>(
        `/api/food-plans/player/${player.id}/from-template/${selectedTemplateId}`,
      );
      setSelectedPlanId(res.foodPlan.id);
      notify(isKu ? 'پرۆگرامی خۆراک دانرا.' : 'Food plan assigned.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomBlank = async () => {
    setSaving(true);
    try {
      const firstName = player.full_name.split(/\s+/)[0] || player.full_name;
      const res = await api.post<{ foodPlan: PlayerFoodPlan }>(`/api/food-plans/player/${player.id}`, {
        title: `${firstName} · ${isKu ? 'پلانی خۆراکی تایبەت' : 'Custom Food Plan'}`,
        goal: player.goal,
        targetCalories: suggestedMacros.targetCalories,
        targetProtein: suggestedMacros.proteinG,
        targetCarbs: suggestedMacros.carbsG,
        targetFats: suggestedMacros.fatsG,
        waterLiters: 3.5,
        meals: [
          { mealNumber: 1, name: isKu ? 'ژەمی ١: نانی بەیانی' : 'Meal 1: Breakfast', timeHint: '08:00 AM', notes: '', items: [] },
          { mealNumber: 2, name: isKu ? 'ژەمی ٢: نانی نیوەڕۆ' : 'Meal 2: Lunch', timeHint: '01:00 PM', notes: '', items: [] },
          { mealNumber: 3, name: isKu ? 'ژەمی ٣: نانی ئێوارە' : 'Meal 3: Dinner', timeHint: '08:00 PM', notes: '', items: [] },
        ],
      });
      setSelectedPlanId(res.foodPlan.id);
      notify(isKu ? 'پرۆگرامی نوێ دروستکرا.' : 'Custom food plan created.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApplySuggestedMacros = () => {
    setTargetCalories(String(suggestedMacros.targetCalories));
    setTargetProtein(String(suggestedMacros.proteinG));
    setTargetCarbs(String(suggestedMacros.carbsG));
    setTargetFats(String(suggestedMacros.fatsG));
    notify(isKu ? 'ماکرۆ پێشنیارکراوەکان دانران.' : 'Applied calculated macros.', 'info');
  };

  const handleSavePlan = async () => {
    if (!currentPlan) return;
    setSaving(true);
    try {
      await api.put(`/api/food-plans/player/${player.id}/${currentPlan.id}`, {
        title,
        goal,
        startDate,
        targetCalories: Number(targetCalories) || 2100,
        targetProtein: Number(targetProtein) || 170,
        targetCarbs: Number(targetCarbs) || 200,
        targetFats: Number(targetFats) || 65,
        waterLiters: Number(waterLiters) || 3.5,
        supplements,
        coachNotes,
        meals,
      });
      notify(isKu ? 'پرۆگرامی خۆراک پاشەکەوتکرا.' : 'Food plan saved.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSetActive = async (planId: number) => {
    try {
      await api.put(`/api/food-plans/player/${player.id}/${planId}`, { isActive: true });
      notify(isKu ? 'کرایە چالاک.' : 'Set as active.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeletePlan = async (planId: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم پرۆگرامە بسڕدرێتەوە؟' : 'Delete this food plan?',
      confirmLabel: isKu ? 'سڕینەوە' : 'Delete',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/food-plans/player/${player.id}/${planId}`);
      setSelectedPlanId(null);
      notify(isKu ? 'سڕایەوە.' : 'Deleted.', 'info');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="calm-card p-5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <h3 className="flex items-center gap-2 text-base font-bold text-[#17201D] dark:text-white">
            <Utensils className="h-4 w-4 text-amber-600" />
            {isKu ? 'پرۆگرامی خۆراک' : 'Food Plan'}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="calm-input calm-input-sm !w-auto font-semibold"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.target_calories} kcal)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving || !selectedTemplateId}
              onClick={handleAssignTemplate}
              className="btn-primary btn-sm"
            >
              <Sparkles className="h-3.5 w-3.5" /> {isKu ? 'بەکارهێنانی نموونە' : 'Apply Template'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleCreateCustomBlank}
              className="btn-secondary btn-sm"
            >
              <Plus className="h-3.5 w-3.5" /> {isKu ? 'نوێ' : 'New'}
            </button>
          </div>
        </div>

        {foodPlans.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#EAECE8] pt-3 dark:border-white/[0.06]">
            {foodPlans.map((fp) => (
              <button
                key={fp.id}
                type="button"
                onClick={() => setSelectedPlanId(fp.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                  fp.id === currentPlan?.id
                    ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'border-[#DCE1DA] bg-[#F5F7F4] text-[#55635E] hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-[#A3B1AC]'
                }`}
              >
                {fp.is_active === 1 && <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />}
                {fp.title} · {formatDateShort(fp.start_date, lang)}
              </button>
            ))}
          </div>
        )}
      </div>

      {!currentPlan ? (
        <div className="calm-card border-dashed p-12 text-center text-sm text-[#6B7974]">
          {isKu ? 'هێشتا پرۆگرامی خۆراک دانەنراوە.' : 'No food plan assigned yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="calm-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {currentPlan.is_active === 1 ? (
                  <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                    {isKu ? 'چالاک' : 'Active'}
                  </span>
                ) : (
                  <button type="button" onClick={() => void handleSetActive(currentPlan.id)} className="btn-secondary btn-sm">
                    {isKu ? 'بیکە بە چالاک' : 'Set Active'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleApplySuggestedMacros}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800 hover:bg-sky-100 dark:border-sky-800/50 dark:bg-sky-950/40 dark:text-sky-300"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  {isKu ? (
                    <>
                      پێشنیار:{' '}
                      <span dir="ltr" className="inline-block">
                        {suggestedMacros.targetCalories} kcal
                      </span>
                    </>
                  ) : (
                    `Auto-Calc (${suggestedMacros.targetCalories} kcal)`
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setPrintOpen(true)} className="btn-secondary btn-sm">
                  <Printer className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  {isKu ? 'PDF / کۆپی' : 'PDF / Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeletePlan(currentPlan.id)}
                  className="inline-flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-xl border border-rose-200 text-rose-700 transition hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button type="button" disabled={saving} onClick={handleSavePlan} className="btn-primary btn-sm">
                  <Save className="h-3.5 w-3.5" />
                  {saving ? '...' : isKu ? 'پاشەکەوت' : 'Save'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="calm-input font-bold" />
              </div>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="calm-input !text-xs" />
              <div className="flex items-center gap-2">
                <span className="shrink-0 text-xs font-semibold text-[#6B7974]">{isKu ? 'ئاو (L)' : 'Water (L)'}</span>
                <input type="number" step="0.5" value={waterLiters} onChange={(e) => setWaterLiters(e.target.value)} className="calm-input font-mono-num" />
              </div>
            </div>

            <div className="calm-surface mt-3 grid grid-cols-2 gap-3 p-3.5 sm:grid-cols-4">
              {[
                { label: isKu ? 'کالۆری' : 'Calories', planned: plannedTotals.calories, target: targetCalories, setTarget: setTargetCalories },
                { label: isKu ? 'پرۆتین (گ)' : 'Protein (g)', planned: plannedTotals.protein, target: targetProtein, setTarget: setTargetProtein },
                { label: isKu ? 'کارب (گ)' : 'Carbs (g)', planned: plannedTotals.carbs, target: targetCarbs, setTarget: setTargetCarbs },
                { label: isKu ? 'چەوری (گ)' : 'Fats (g)', planned: plannedTotals.fats, target: targetFats, setTarget: setTargetFats },
              ].map((m) => (
                <div key={m.label} className="rounded-xl bg-white p-2.5 shadow-2xs dark:bg-[#191F1D]">
                  <div className="text-[11px] font-semibold text-[#6B7974]">{m.label}</div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="font-mono-num text-sm font-extrabold text-teal-700 dark:text-teal-400">
                      {m.planned}
                    </span>
                    <input
                      type="number"
                      value={m.target}
                      onChange={(e) => m.setTarget(e.target.value)}
                      className="font-mono-num w-14 rounded-lg border border-[#D8DFD6] bg-[#F8FAF7] px-1 py-0.5 text-center text-xs font-bold dark:border-white/10 dark:bg-[#141918]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <textarea
                rows={2}
                value={supplements}
                onChange={(e) => setSupplements(e.target.value)}
                placeholder={isKu ? 'تەواوکەرە خۆراکییەکان...' : 'Supplements...'}
                className="calm-input !text-xs"
              />
              <textarea
                rows={2}
                value={coachNotes}
                onChange={(e) => setCoachNotes(e.target.value)}
                placeholder={isKu ? 'تێبینی و گۆڕینەوەی خۆراک...' : 'Nutrition notes & swaps...'}
                className="calm-input !text-xs"
              />
            </div>
          </div>

          <FoodMealsEditor meals={meals} onChange={setMeals} foods={foods} />
        </div>
      )}

      {currentPlan && printOpen && (
        <Suspense fallback={null}>
          <PrintPlanModal
            open={printOpen}
            onClose={() => setPrintOpen(false)}
            player={player}
            type="food"
            foodPlan={{
              ...currentPlan,
              title,
              goal,
              start_date: startDate,
              target_calories: Number(targetCalories) || 2100,
              target_protein: Number(targetProtein) || 170,
              target_carbs: Number(targetCarbs) || 200,
              target_fats: Number(targetFats) || 65,
              water_liters: Number(waterLiters) || 3.5,
              supplements,
              coach_notes: coachNotes,
              meals,
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
