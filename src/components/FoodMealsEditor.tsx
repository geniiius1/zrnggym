import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateFoodCategory } from '../i18n/translations';
import type { FoodLibraryItem, FoodPlanMeal, MealFoodItem } from '../types';

interface FoodMealsEditorProps {
  meals: FoodPlanMeal[];
  onChange: (meals: FoodPlanMeal[]) => void;
  foods: FoodLibraryItem[];
}

export const FoodMealsEditor: React.FC<FoodMealsEditorProps> = ({ meals, onChange, foods }) => {
  const { lang } = useAuth();
  const isKu = lang === 'ku';

  const [catFilterByMeal, setCatFilterByMeal] = useState<Record<number, string>>({});
  const [selectedFoodByMeal, setSelectedFoodByMeal] = useState<Record<number, string>>({});

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(foods.map((f) => f.category)))],
    [foods],
  );

  const addMeal = () => {
    const nextNum = meals.length + 1;
    onChange([
      ...meals,
      {
        mealNumber: nextNum,
        name: isKu ? `ژەمی ${nextNum}` : `Meal ${nextNum}`,
        timeHint: '',
        notes: '',
        items: [],
      },
    ]);
  };

  const updateMeal = (idx: number, patch: Partial<FoodPlanMeal>) => {
    onChange(meals.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const removeMeal = (idx: number) => {
    const next = meals.filter((_, i) => i !== idx).map((m, i) => ({ ...m, mealNumber: i + 1 }));
    onChange(next);
  };

  const addFoodFromLibrary = (mealIdx: number) => {
    const fId = Number(selectedFoodByMeal[mealIdx]);
    const lib = foods.find((f) => f.id === fId);
    if (!lib) return;
    const item: MealFoodItem = {
      foodName: lib.name,
      quantityLabel: lib.serving_label,
      calories: lib.calories,
      protein: lib.protein_g,
      carbs: lib.carbs_g,
      fats: lib.fats_g,
    };
    updateMeal(mealIdx, { items: [...meals[mealIdx].items, item] });
  };

  const addCustomFood = (mealIdx: number) => {
    updateMeal(mealIdx, {
      items: [
        ...meals[mealIdx].items,
        {
          foodName: '',
          quantityLabel: '100g',
          calories: 0,
          protein: 0,
          carbs: 0,
          fats: 0,
        },
      ],
    });
  };

  const updateItem = (mealIdx: number, itemIdx: number, patch: Partial<MealFoodItem>) => {
    updateMeal(mealIdx, {
      items: meals[mealIdx].items.map((it, i) => (i === itemIdx ? { ...it, ...patch } : it)),
    });
  };

  const removeItem = (mealIdx: number, itemIdx: number) => {
    updateMeal(mealIdx, {
      items: meals[mealIdx].items.filter((_, i) => i !== itemIdx),
    });
  };

  return (
    <div className="space-y-4">
      {meals.map((meal, mealIdx) => {
        const activeCat = catFilterByMeal[mealIdx] || 'All';
        const filteredFoods = activeCat === 'All' ? foods : foods.filter((f) => f.category === activeCat);
        const mealTotals = meal.items.reduce(
          (acc, it) => ({
            cal: acc.cal + (Number(it.calories) || 0),
            p: acc.p + (Number(it.protein) || 0),
            c: acc.c + (Number(it.carbs) || 0),
            f: acc.f + (Number(it.fats) || 0),
          }),
          { cal: 0, p: 0, c: 0, f: 0 },
        );

        return (
          <div key={mealIdx} className="calm-card p-5">
            <div className="mb-3 flex flex-col gap-2 border-b border-[#EAECE8] pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.06]">
              <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={meal.name}
                  onChange={(e) => updateMeal(mealIdx, { name: e.target.value })}
                  placeholder={isKu ? `ژەمی ${mealIdx + 1}` : `Meal ${mealIdx + 1}`}
                  className="calm-input calm-input-sm font-bold"
                />
                <input
                  type="text"
                  value={meal.timeHint}
                  onChange={(e) => updateMeal(mealIdx, { timeHint: e.target.value })}
                  placeholder={isKu ? 'کاتی ژەم...' : 'Time...'}
                  className="calm-input calm-input-sm"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num rounded-xl bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                  {Math.round(mealTotals.cal)} {isKu ? 'کالۆری' : 'kcal'} · {Math.round(mealTotals.p)}
                  {isKu ? 'پ' : 'P'} / {Math.round(mealTotals.c)}
                  {isKu ? 'ک' : 'C'} / {Math.round(mealTotals.f)}
                  {isKu ? 'چ' : 'F'}
                </span>
                <button
                  type="button"
                  onClick={() => removeMeal(mealIdx)}
                  className="inline-flex h-[36px] w-[36px] items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {meal.items.map((item, itemIdx) => (
                <div key={itemIdx} className="calm-surface grid grid-cols-12 items-center gap-2 p-2.5">
                  <div className="col-span-12 sm:col-span-4">
                    <input
                      type="text"
                      value={item.foodName}
                      onChange={(e) => updateItem(mealIdx, itemIdx, { foodName: e.target.value })}
                      placeholder={isKu ? 'خواردن' : 'Food'}
                      className="calm-input calm-input-sm font-semibold"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-3">
                    <input
                      type="text"
                      value={item.quantityLabel}
                      onChange={(e) => updateItem(mealIdx, itemIdx, { quantityLabel: e.target.value })}
                      placeholder="150g"
                      className="calm-input calm-input-sm"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1">
                    <input
                      type="number"
                      value={item.calories}
                      onChange={(e) => updateItem(mealIdx, itemIdx, { calories: Number(e.target.value) || 0 })}
                      className="calm-input calm-input-sm font-mono-num !px-1 text-center font-bold"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1">
                    <input
                      type="number"
                      step="0.5"
                      value={item.protein}
                      onChange={(e) => updateItem(mealIdx, itemIdx, { protein: Number(e.target.value) || 0 })}
                      className="calm-input calm-input-sm font-mono-num !px-1 text-center"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1">
                    <input
                      type="number"
                      step="0.5"
                      value={item.carbs}
                      onChange={(e) => updateItem(mealIdx, itemIdx, { carbs: Number(e.target.value) || 0 })}
                      className="calm-input calm-input-sm font-mono-num !px-1 text-center"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <input
                      type="number"
                      step="0.5"
                      value={item.fats}
                      onChange={(e) => updateItem(mealIdx, itemIdx, { fats: Number(e.target.value) || 0 })}
                      className="calm-input calm-input-sm font-mono-num !px-1 text-center"
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button type="button" onClick={() => removeItem(mealIdx, itemIdx)} className="rounded-lg p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EAECE8] pt-3 dark:border-white/[0.06]">
              <select
                value={activeCat}
                onChange={(e) => setCatFilterByMeal((p) => ({ ...p, [mealIdx]: e.target.value }))}
                className="calm-input calm-input-sm !w-auto"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {translateFoodCategory(c, lang)}
                  </option>
                ))}
              </select>

              <select
                value={selectedFoodByMeal[mealIdx] || ''}
                onChange={(e) => setSelectedFoodByMeal((p) => ({ ...p, [mealIdx]: e.target.value }))}
                className="calm-input calm-input-sm min-w-[200px] flex-1"
              >
                <option value="">{isKu ? 'هەڵبژاردنی خواردن...' : 'Select food...'}</option>
                {filteredFoods.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {f.serving_label} ({f.calories} kcal)
                  </option>
                ))}
              </select>

              <button type="button" onClick={() => addFoodFromLibrary(mealIdx)} className="btn-primary btn-sm">
                <Plus className="h-3.5 w-3.5" /> {isKu ? 'زیادکردن' : 'Add'}
              </button>

              <button type="button" onClick={() => addCustomFood(mealIdx)} className="btn-secondary btn-sm">
                {isKu ? '+ تایبەت' : '+ Custom'}
              </button>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={addMeal}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#CFD7CD] py-3 text-xs font-bold text-[#5C6964] transition hover:border-teal-600 hover:text-teal-700 dark:border-white/15 dark:text-[#96A49F]"
      >
        <Plus className="h-4 w-4" />
        {isKu ? `زیادکردنی ژەمی ${meals.length + 1}` : `Add Meal ${meals.length + 1}`}
      </button>
    </div>
  );
};
