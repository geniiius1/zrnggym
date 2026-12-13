import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translateMuscle } from '../i18n/translations';
import type { CourseDay, CourseExerciseItem, ExerciseLibraryItem } from '../types';

interface CourseDaysEditorProps {
  days: CourseDay[];
  onChange: (days: CourseDay[]) => void;
  exercises: ExerciseLibraryItem[];
}

export const CourseDaysEditor: React.FC<CourseDaysEditorProps> = ({ days, onChange, exercises }) => {
  const { lang } = useAuth();
  const isKu = lang === 'ku';

  const [muscleFilterByDay, setMuscleFilterByDay] = useState<Record<number, string>>({});
  const [selectedExByDay, setSelectedExByDay] = useState<Record<number, string>>({});

  const muscleGroups = useMemo(
    () => ['All', ...Array.from(new Set(exercises.map((e) => e.muscle_group)))],
    [exercises],
  );

  const addDay = () => {
    const nextNum = days.length + 1;
    onChange([
      ...days,
      {
        dayNumber: nextNum,
        title: isKu ? `ڕۆژی ${nextNum}: ڕاهێنان` : `Day ${nextNum}: Training Session`,
        focus: '',
        warmup: isKu ? '٥ خولەک کاردیۆ و گەرمکردن' : '5 min cardio + mobility',
        exercises: [],
      },
    ]);
  };

  const updateDay = (idx: number, patch: Partial<CourseDay>) => {
    onChange(days.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const removeDay = (idx: number) => {
    const next = days.filter((_, i) => i !== idx).map((d, i) => ({ ...d, dayNumber: i + 1 }));
    onChange(next);
  };

  const addExerciseFromLibrary = (dayIdx: number) => {
    const exId = Number(selectedExByDay[dayIdx]);
    const lib = exercises.find((e) => e.id === exId);
    if (!lib) return;
    const item: CourseExerciseItem = {
      name: lib.name,
      muscleGroup: lib.muscle_group,
      sets: lib.default_sets || '3',
      reps: lib.default_reps || '10-12',
      rest: lib.default_rest || '90s',
      tempo: '2-0-1',
      notes: lib.cues || '',
    };
    const day = days[dayIdx];
    updateDay(dayIdx, { exercises: [...day.exercises, item] });
  };

  const addCustomExercise = (dayIdx: number) => {
    const day = days[dayIdx];
    updateDay(dayIdx, {
      exercises: [
        ...day.exercises,
        {
          name: '',
          muscleGroup: 'Chest',
          sets: '3',
          reps: '10-12',
          rest: '90s',
          tempo: '',
          notes: '',
        },
      ],
    });
  };

  const updateExercise = (dayIdx: number, exIdx: number, patch: Partial<CourseExerciseItem>) => {
    const day = days[dayIdx];
    updateDay(dayIdx, {
      exercises: day.exercises.map((ex, i) => (i === exIdx ? { ...ex, ...patch } : ex)),
    });
  };

  const moveExercise = (dayIdx: number, exIdx: number, dir: -1 | 1) => {
    const list = [...days[dayIdx].exercises];
    const target = exIdx + dir;
    if (target < 0 || target >= list.length) return;
    [list[exIdx], list[target]] = [list[target], list[exIdx]];
    updateDay(dayIdx, { exercises: list });
  };

  const removeExercise = (dayIdx: number, exIdx: number) => {
    updateDay(dayIdx, {
      exercises: days[dayIdx].exercises.filter((_, i) => i !== exIdx),
    });
  };

  return (
    <div className="space-y-4">
      {days.map((day, dayIdx) => {
        const activeMuscle = muscleFilterByDay[dayIdx] || 'All';
        const filteredExercises =
          activeMuscle === 'All' ? exercises : exercises.filter((e) => e.muscle_group === activeMuscle);

        return (
          <div key={dayIdx} className="calm-card p-5">
            <div className="mb-3 flex flex-col gap-2 border-b border-[#EAECE8] pb-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.06]">
              <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={day.title}
                  onChange={(e) => updateDay(dayIdx, { title: e.target.value })}
                  placeholder={isKu ? `ڕۆژی ${dayIdx + 1}` : `Day ${dayIdx + 1}`}
                  className="calm-input calm-input-sm font-bold"
                />
                <input
                  type="text"
                  value={day.warmup}
                  onChange={(e) => updateDay(dayIdx, { warmup: e.target.value })}
                  placeholder={isKu ? 'گەرمکردن...' : 'Warm-up...'}
                  className="calm-input calm-input-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => removeDay(dayIdx)}
                className="inline-flex h-[36px] w-[36px] items-center justify-center self-end rounded-xl text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {day.exercises.map((ex, exIdx) => (
                <div key={exIdx} className="calm-surface grid grid-cols-12 items-center gap-2 p-2.5">
                  <div className="col-span-12 sm:col-span-4">
                    <input
                      type="text"
                      value={ex.name}
                      onChange={(e) => updateExercise(dayIdx, exIdx, { name: e.target.value })}
                      placeholder={isKu ? 'ناوی ڕاهێنان' : 'Exercise name'}
                      className="calm-input calm-input-sm font-semibold"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1">
                    <input
                      type="text"
                      value={ex.sets}
                      onChange={(e) => updateExercise(dayIdx, exIdx, { sets: e.target.value })}
                      placeholder={isKu ? 'سێت' : 'Sets'}
                      className="calm-input calm-input-sm font-mono-num !px-1.5 text-center font-bold"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="text"
                      value={ex.reps}
                      onChange={(e) => updateExercise(dayIdx, exIdx, { reps: e.target.value })}
                      placeholder={isKu ? 'دووبارە' : 'Reps'}
                      className="calm-input calm-input-sm font-mono-num !px-2 text-center font-bold"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-1">
                    <input
                      type="text"
                      value={ex.rest}
                      onChange={(e) => updateExercise(dayIdx, exIdx, { rest: e.target.value })}
                      placeholder={isKu ? 'پشوو' : 'Rest'}
                      className="calm-input calm-input-sm font-mono-num !px-1.5 text-center"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-3">
                    <input
                      type="text"
                      value={ex.notes}
                      onChange={(e) => updateExercise(dayIdx, exIdx, { notes: e.target.value })}
                      placeholder={isKu ? 'تێبینی...' : 'Cue / note...'}
                      className="calm-input calm-input-sm"
                    />
                  </div>
                  <div className="col-span-12 flex items-center justify-end gap-0.5 sm:col-span-1">
                    <button type="button" onClick={() => moveExercise(dayIdx, exIdx, -1)} className="rounded p-1 text-[#7D8A85] hover:bg-white dark:hover:bg-white/10">
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button type="button" onClick={() => moveExercise(dayIdx, exIdx, 1)} className="rounded p-1 text-[#7D8A85] hover:bg-white dark:hover:bg-white/10">
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button type="button" onClick={() => removeExercise(dayIdx, exIdx)} className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EAECE8] pt-3 dark:border-white/[0.06]">
              <select
                value={activeMuscle}
                onChange={(e) => setMuscleFilterByDay((p) => ({ ...p, [dayIdx]: e.target.value }))}
                className="calm-input calm-input-sm !w-auto"
              >
                {muscleGroups.map((m) => (
                  <option key={m} value={m}>
                    {translateMuscle(m, lang)}
                  </option>
                ))}
              </select>

              <select
                value={selectedExByDay[dayIdx] || ''}
                onChange={(e) => setSelectedExByDay((p) => ({ ...p, [dayIdx]: e.target.value }))}
                className="calm-input calm-input-sm min-w-[200px] flex-1"
              >
                <option value="">{isKu ? 'هەڵبژاردن لە ڕاهێنانەکان...' : 'Select exercise...'}</option>
                {filteredExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({translateMuscle(ex.muscle_group, lang)} · {ex.default_sets}x{ex.default_reps})
                  </option>
                ))}
              </select>

              <button type="button" onClick={() => addExerciseFromLibrary(dayIdx)} className="btn-primary btn-sm">
                <Plus className="h-3.5 w-3.5" /> {isKu ? 'زیادکردن' : 'Add'}
              </button>

              <button type="button" onClick={() => addCustomExercise(dayIdx)} className="btn-secondary btn-sm">
                {isKu ? '+ تایبەت' : '+ Custom'}
              </button>
            </div>
          </div>
        );
      })}

      <button
        type="button"
        onClick={addDay}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#CFD7CD] py-3 text-xs font-bold text-[#5C6964] transition hover:border-teal-600 hover:text-teal-700 dark:border-white/15 dark:text-[#96A49F]"
      >
        <Plus className="h-4 w-4" />
        {isKu ? `زیادکردنی ڕۆژی ${days.length + 1}` : `Add Day ${days.length + 1}`}
      </button>
    </div>
  );
};
