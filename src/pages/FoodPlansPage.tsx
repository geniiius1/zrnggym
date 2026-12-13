import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Edit3, Plus, Save, Search, Trash2, Utensils, X } from 'lucide-react';
import { api } from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { translateFoodCategory, translateGoal } from '../i18n/translations';
import type { FoodLibraryItem, FoodPlanMeal, FoodPlanTemplate } from '../types';
import { sumFoodPlanMacros } from '../utils/format';

const FoodMealsEditor = lazy(() =>
  import('../components/FoodMealsEditor').then((m) => ({ default: m.FoodMealsEditor })),
);

export const FoodPlansPage: React.FC = () => {
  const { lang, t, notify, confirmAction } = useAuth();
  const isKu = lang === 'ku';

  const [subTab, setSubTab] = useState<'templates' | 'foods'>('templates');
  const [templates, setTemplates] = useState<FoodPlanTemplate[]>(() => {
    const peek = api.getPeek<{ templates: FoodPlanTemplate[] }>('/api/food-plans/templates');
    return peek?.templates || [];
  });
  const [foods, setFoods] = useState<FoodLibraryItem[]>(() => {
    const peek = api.getPeek<{ foods: FoodLibraryItem[] }>('/api/food-plans/foods');
    return peek?.foods || [];
  });
  const [loading, setLoading] = useState<boolean>(
    () => !(api.getPeek('/api/food-plans/templates') && api.getPeek('/api/food-plans/foods')),
  );

  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<FoodPlanTemplate | null>(null);
  const [tplTitle, setTplTitle] = useState('');
  const [tplGoal, setTplGoal] = useState('Fat Loss');
  const [tplCalories, setTplCalories] = useState('2100');
  const [tplProtein, setTplProtein] = useState('175');
  const [tplCarbs, setTplCarbs] = useState('200');
  const [tplFats, setTplFats] = useState('65');
  const [tplWater, setTplWater] = useState('3.5');
  const [tplSupplements, setTplSupplements] = useState('');
  const [tplDescription, setTplDescription] = useState('');
  const [tplMeals, setTplMeals] = useState<FoodPlanMeal[]>([]);
  const [savingTpl, setSavingTpl] = useState(false);

  const [foodSearch, setFoodSearch] = useState('');
  const [foodCatFilter, setFoodCatFilter] = useState('All');
  const [newFoodName, setNewFoodName] = useState('');
  const [newFoodCat, setNewFoodCat] = useState('Protein');
  const [newFoodServing, setNewFoodServing] = useState('100g');
  const [newFoodCal, setNewFoodCal] = useState('');
  const [newFoodPro, setNewFoodPro] = useState('');
  const [newFoodCarb, setNewFoodCarb] = useState('');
  const [newFoodFat, setNewFoodFat] = useState('');

  const loadData = useCallback(async () => {
    const hasCache = Boolean(api.getPeek('/api/food-plans/templates') && api.getPeek('/api/food-plans/foods'));
    if (!hasCache) setLoading(true);
    try {
      const [tRes, fRes] = await Promise.all([
        api.get<{ templates: FoodPlanTemplate[] }>('/api/food-plans/templates'),
        api.get<{ foods: FoodLibraryItem[] }>('/api/food-plans/foods'),
      ]);
      setTemplates(tRes.templates);
      setFoods(fRes.foods);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openNewTemplate = () => {
    setEditingTpl(null);
    setTplTitle('');
    setTplGoal('Fat Loss');
    setTplCalories('2100');
    setTplProtein('175');
    setTplCarbs('200');
    setTplFats('65');
    setTplWater('3.5');
    setTplSupplements('');
    setTplDescription('');
    setTplMeals([
      { mealNumber: 1, name: isKu ? 'ژەمی ١: نانی بەیانی' : 'Meal 1: Breakfast', timeHint: '08:00 AM', notes: '', items: [] },
      { mealNumber: 2, name: isKu ? 'ژەمی ٢: نانی نیوەڕۆ' : 'Meal 2: Lunch', timeHint: '01:00 PM', notes: '', items: [] },
      { mealNumber: 3, name: isKu ? 'ژەمی ٣: نانی ئێوارە' : 'Meal 3: Dinner', timeHint: '08:00 PM', notes: '', items: [] },
    ]);
    setTplModalOpen(true);
  };

  const openEditTemplate = (tpl: FoodPlanTemplate) => {
    setEditingTpl(tpl);
    setTplTitle(tpl.title);
    setTplGoal(tpl.goal);
    setTplCalories(String(tpl.target_calories));
    setTplProtein(String(tpl.target_protein));
    setTplCarbs(String(tpl.target_carbs));
    setTplFats(String(tpl.target_fats));
    setTplWater(String(tpl.water_liters));
    setTplSupplements(tpl.supplements || '');
    setTplDescription(tpl.description || '');
    setTplMeals(tpl.meals || []);
    setTplModalOpen(true);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitle.trim()) return;
    setSavingTpl(true);
    try {
      const payload = {
        title: tplTitle,
        goal: tplGoal,
        targetCalories: Number(tplCalories) || 2100,
        targetProtein: Number(tplProtein) || 170,
        targetCarbs: Number(tplCarbs) || 200,
        targetFats: Number(tplFats) || 65,
        waterLiters: Number(tplWater) || 3.5,
        supplements: tplSupplements,
        description: tplDescription,
        meals: tplMeals,
      };
      if (editingTpl) {
        await api.put(`/api/food-plans/templates/${editingTpl.id}`, payload);
        notify(isKu ? 'نموونەی خۆراک نوێکرایەوە!' : 'Food plan template updated!', 'success');
      } else {
        await api.post('/api/food-plans/templates', payload);
        notify(isKu ? 'نموونەی خۆراکی نوێ پاشەکەوتکرا!' : 'New food plan template saved!', 'success');
      }
      setTplModalOpen(false);
      void loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (id: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم نموونەی خۆراکە بسڕدرێتەوە؟' : 'Delete this food plan template?',
      confirmLabel: t.actions.delete,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/food-plans/templates/${id}`);
      notify(isKu ? 'نموونە سڕایەوە.' : 'Template deleted.', 'info');
      void loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleAddFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFoodName.trim()) return;
    try {
      await api.post('/api/food-plans/foods', {
        name: newFoodName,
        category: newFoodCat,
        servingLabel: newFoodServing,
        calories: Number(newFoodCal) || 0,
        proteinG: Number(newFoodPro) || 0,
        carbsG: Number(newFoodCarb) || 0,
        fatsG: Number(newFoodFat) || 0,
      });
      setNewFoodName('');
      setNewFoodCal('');
      setNewFoodPro('');
      setNewFoodCarb('');
      setNewFoodFat('');
      notify(isKu ? 'خواردن زیادکرا بۆ داتابەیس!' : 'Food item added!', 'success');
      void loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteFood = async (id: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم خواردنە بسڕدرێتەوە؟' : 'Remove this food item?',
      confirmLabel: t.actions.delete,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/food-plans/foods/${id}`);
      notify(isKu ? 'خواردن سڕایەوە.' : 'Food item removed.', 'info');
      void loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const filteredFoods = foods.filter((f) => {
    const matchCat = foodCatFilter === 'All' || f.category === foodCatFilter;
    const matchText = !foodSearch.trim() || f.name.toLowerCase().includes(foodSearch.toLowerCase());
    return matchCat && matchText;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
            {t.foodPlans.title}
          </h1>
          <p className="mt-1 text-sm text-[#6B7974] dark:text-[#8E9C97]">{t.foodPlans.subtitle}</p>
        </div>

        <button type="button" onClick={openNewTemplate} className="btn-primary">
          <Plus className="h-4 w-4" />
          {t.foodPlans.newTemplate}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setSubTab('templates')}
          className={subTab === 'templates' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
        >
          {t.foodPlans.templatesTab} ({templates.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('foods')}
          className={subTab === 'foods' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
        >
          {t.foodPlans.foodsTab} ({foods.length})
        </button>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-[#E5E8E2] dark:bg-white/10" />
      ) : subTab === 'templates' ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((tpl) => {
            const totals = sumFoodPlanMacros(tpl.meals);
            return (
              <div key={tpl.id} className="calm-card flex flex-col justify-between p-6">
                <div>
                  <div className="flex items-start gap-3">
                    <div className="rounded-2xl bg-amber-50 p-2.5 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
                      <Utensils className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#17201D] dark:text-white">
                        <span dir="auto">{tpl.title}</span>
                      </h3>
                      <div className="text-xs text-[#6B7974]">
                        {translateGoal(tpl.goal, lang)} · {tpl.meals.length} {isKu ? 'ژەم' : 'Meals'} ·{' '}
                        <span dir="ltr" className="inline-block">
                          {tpl.water_liters}L
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="calm-surface font-mono-num mt-4 grid grid-cols-4 gap-1.5 p-3 text-center text-xs">
                    <div>
                      <div className="text-[10px] text-[#7D8A85]">{isKu ? 'کالۆری' : 'Kcal'}</div>
                      <div className="font-bold text-teal-700 dark:text-teal-400">{totals.calories}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7D8A85]">{isKu ? 'پرۆتین' : 'Prot'}</div>
                      <div className="font-bold">{totals.protein}{isKu ? 'گ' : 'g'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7D8A85]">{isKu ? 'کارب' : 'Carb'}</div>
                      <div className="font-bold">{totals.carbs}{isKu ? 'گ' : 'g'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7D8A85]">{isKu ? 'چەوری' : 'Fat'}</div>
                      <div className="font-bold">{totals.fats}{isKu ? 'گ' : 'g'}</div>
                    </div>
                  </div>

                  {tpl.description && (
                    <p className="mt-3 text-xs leading-relaxed text-[#55635E] dark:text-[#A3B1AC]">
                      <span dir="auto">{tpl.description}</span>
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#EAECE8] pt-3.5 dark:border-white/[0.06]">
                  <button type="button" onClick={() => openEditTemplate(tpl)} className="btn-primary btn-sm">
                    <Edit3 className="h-3.5 w-3.5" /> {isKu ? 'دەستکاری نموونە' : 'Edit Template'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteTemplate(tpl.id)}
                    className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleAddFood} className="calm-card p-6">
            <h3 className="mb-3 text-sm font-bold text-[#17201D] dark:text-white">
              {isKu ? 'زیادکردنی خواردن بۆ کتێبخانە' : 'Add Food to Master Database'}
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
              <div className="col-span-2">
                <input
                  type="text"
                  required
                  value={newFoodName}
                  onChange={(e) => setNewFoodName(e.target.value)}
                  placeholder={isKu ? 'ناوی خواردن...' : 'Food name'}
                  className="calm-input calm-input-sm"
                />
              </div>
              <select value={newFoodCat} onChange={(e) => setNewFoodCat(e.target.value)} className="calm-input calm-input-sm">
                {['Protein', 'Carbs', 'Fats', 'Vegetables', 'Fruits', 'Dairy', 'Supplements', 'Meals'].map((c) => (
                  <option key={c} value={c}>
                    {translateFoodCategory(c, lang)}
                  </option>
                ))}
              </select>
              <input type="text" value={newFoodServing} onChange={(e) => setNewFoodServing(e.target.value)} placeholder="100g" className="calm-input calm-input-sm" />
              <input type="number" value={newFoodCal} onChange={(e) => setNewFoodCal(e.target.value)} placeholder={isKu ? 'کالۆری' : 'Kcal'} className="calm-input calm-input-sm font-mono-num" />
              <input type="number" step="0.5" value={newFoodPro} onChange={(e) => setNewFoodPro(e.target.value)} placeholder={isKu ? 'پرۆتین (گ)' : 'Prot (g)'} className="calm-input calm-input-sm font-mono-num" />
              <input type="number" step="0.5" value={newFoodCarb} onChange={(e) => setNewFoodCarb(e.target.value)} placeholder={isKu ? 'کارب (گ)' : 'Carb (g)'} className="calm-input calm-input-sm font-mono-num" />
              <input type="number" step="0.5" value={newFoodFat} onChange={(e) => setNewFoodFat(e.target.value)} placeholder={isKu ? 'چەوری (گ)' : 'Fat (g)'} className="calm-input calm-input-sm font-mono-num" />
            </div>
            <div className="mt-3 flex justify-end">
              <button type="submit" className="btn-primary btn-sm">
                <Plus className="h-3.5 w-3.5" /> {isKu ? 'زیادکردنی خواردن' : 'Add Food Item'}
              </button>
            </div>
          </form>

          <div className="calm-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECE8] p-4 dark:border-white/[0.06]">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B9893]" />
                <input
                  type="text"
                  value={foodSearch}
                  onChange={(e) => setFoodSearch(e.target.value)}
                  placeholder={isKu ? 'گەڕان لە خواردنەکان...' : 'Search foods...'}
                  className="calm-input calm-input-sm ps-9 pe-8"
                />
                {foodSearch && (
                  <button
                    type="button"
                    onClick={() => setFoodSearch('')}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#7D8A85] hover:text-[#17201D]"
                    aria-label="Clear food search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <select
                value={foodCatFilter}
                onChange={(e) => setFoodCatFilter(e.target.value)}
                className="calm-input calm-input-sm !w-auto font-semibold"
              >
                <option value="All">{isKu ? 'هەموو بەشەکان' : 'All Categories'}</option>
                {Array.from(new Set(foods.map((f) => f.category))).map((c) => (
                  <option key={c} value={c}>
                    {translateFoodCategory(c, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-[#F8FAF7] text-[11px] text-[#6B7974] uppercase dark:bg-white/[0.02]">
                  <tr>
                    <th className="px-5 py-3">{isKu ? 'خواردن' : 'Food'}</th>
                    <th className="px-3 py-3">{isKu ? 'بەش' : 'Category'}</th>
                    <th className="px-3 py-3">{isKu ? 'بڕ' : 'Serving'}</th>
                    <th className="px-3 py-3 text-end">{isKu ? 'کالۆری' : 'Calories'}</th>
                    <th className="px-3 py-3 text-end">{isKu ? 'پرۆتین / کارب / چەوری' : 'P / C / F (g)'}</th>
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EC] dark:divide-white/[0.05]">
                  {filteredFoods.map((f) => (
                    <tr key={f.id}>
                      <td className="px-5 py-3 font-semibold text-[#17201D] dark:text-white">
                        <span dir="auto">{f.name}</span>
                      </td>
                      <td className="px-3 py-3">{translateFoodCategory(f.category, lang)}</td>
                      <td className="px-3 py-3 text-[#6B7974]">
                        <span dir="auto">{f.serving_label}</span>
                      </td>
                      <td className="font-mono-num px-3 py-3 text-end font-bold text-teal-700 dark:text-teal-400">
                        <span dir="ltr" className="inline-block">
                          {f.calories} {isKu ? 'کالۆری' : 'kcal'}
                        </span>
                      </td>
                      <td className="font-mono-num px-3 py-3 text-end">
                        <span dir="ltr" className="inline-block">
                          {f.protein_g} / {f.carbs_g} / {f.fats_g}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => void handleDeleteFood(f.id)}
                          className="text-[#8B9893] hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={tplModalOpen}
        onClose={() => setTplModalOpen(false)}
        title={
          editingTpl
            ? `${isKu ? 'دەستکاری نموونەی خۆراک' : 'Edit Food Template'} · ${editingTpl.title}`
            : t.foodPlans.newTemplate
        }
        maxWidthClass="max-w-5xl"
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ناونیشانی نموونە *' : 'Template Title *'}</label>
              <input type="text" required value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} className="calm-input font-bold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ئامانج' : 'Goal'}</label>
              <input type="text" value={tplGoal} onChange={(e) => setTplGoal(e.target.value)} className="calm-input" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'کالۆری' : 'Kcal'}</label>
              <input type="number" value={tplCalories} onChange={(e) => setTplCalories(e.target.value)} className="calm-input calm-input-sm font-mono-num" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'پرۆتین (گ)' : 'Protein (g)'}</label>
              <input type="number" value={tplProtein} onChange={(e) => setTplProtein(e.target.value)} className="calm-input calm-input-sm font-mono-num" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'کارب (گ)' : 'Carbs (g)'}</label>
              <input type="number" value={tplCarbs} onChange={(e) => setTplCarbs(e.target.value)} className="calm-input calm-input-sm font-mono-num" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'چەوری (گ)' : 'Fats (g)'}</label>
              <input type="number" value={tplFats} onChange={(e) => setTplFats(e.target.value)} className="calm-input calm-input-sm font-mono-num" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ئاو (لیتر)' : 'Water (L)'}</label>
              <input type="number" step="0.5" value={tplWater} onChange={(e) => setTplWater(e.target.value)} className="calm-input calm-input-sm font-mono-num" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input type="text" value={tplDescription} onChange={(e) => setTplDescription(e.target.value)} placeholder={isKu ? 'وەسف...' : 'Short description...'} className="calm-input !text-xs" />
            <input type="text" value={tplSupplements} onChange={(e) => setTplSupplements(e.target.value)} placeholder={isKu ? 'تەواوکەرەکان...' : 'Supplements...'} className="calm-input !text-xs" />
          </div>

          {tplModalOpen && (
            <Suspense fallback={<div className="h-32 animate-pulse rounded-2xl bg-[#E4E8E2] dark:bg-white/10" />}>
              <FoodMealsEditor meals={tplMeals} onChange={setTplMeals} foods={foods} />
            </Suspense>
          )}

          <div className="flex justify-end gap-3 border-t border-[#EAECE8] pt-4 dark:border-white/[0.06]">
            <button type="button" onClick={() => setTplModalOpen(false)} className="btn-secondary">
              {t.actions.cancel}
            </button>
            <button type="submit" disabled={savingTpl} className="btn-primary">
              <Save className="h-3.5 w-3.5" />
              {savingTpl ? t.actions.saving : t.actions.save}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
