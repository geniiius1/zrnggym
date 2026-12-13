import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { Dumbbell, Edit3, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { api } from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { translateEquipment, translateGoal, translateLevel, translateMuscle } from '../i18n/translations';
import type { CourseDay, CourseTemplate, ExerciseLibraryItem } from '../types';

const CourseDaysEditor = lazy(() =>
  import('../components/CourseDaysEditor').then((m) => ({ default: m.CourseDaysEditor })),
);

export const CoursesPage: React.FC = () => {
  const { lang, t, notify, confirmAction } = useAuth();
  const isKu = lang === 'ku';

  const [subTab, setSubTab] = useState<'templates' | 'exercises'>('templates');
  const [templates, setTemplates] = useState<CourseTemplate[]>(() => {
    const peek = api.getPeek<{ templates: CourseTemplate[] }>('/api/courses/templates');
    return peek?.templates || [];
  });
  const [exercises, setExercises] = useState<ExerciseLibraryItem[]>(() => {
    const peek = api.getPeek<{ exercises: ExerciseLibraryItem[] }>('/api/courses/exercises');
    return peek?.exercises || [];
  });
  const [loading, setLoading] = useState<boolean>(
    () => !(api.getPeek('/api/courses/templates') && api.getPeek('/api/courses/exercises')),
  );

  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<CourseTemplate | null>(null);
  const [tplTitle, setTplTitle] = useState('');
  const [tplGoal, setTplGoal] = useState('Muscle Gain');
  const [tplLevel, setTplLevel] = useState('Intermediate');
  const [tplDescription, setTplDescription] = useState('');
  const [tplCardio, setTplCardio] = useState('');
  const [tplDays, setTplDays] = useState<CourseDay[]>([]);
  const [savingTpl, setSavingTpl] = useState(false);

  const [exSearch, setExSearch] = useState('');
  const [exMuscleFilter, setExMuscleFilter] = useState('All');
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('Chest');
  const [newExEquip, setNewExEquip] = useState('Barbell');
  const [newExSets, setNewExSets] = useState('3');
  const [newExReps, setNewExReps] = useState('10-12');
  const [newExRest, setNewExRest] = useState('90s');
  const [newExCues, setNewExCues] = useState('');

  const loadData = useCallback(async () => {
    const hasCache = Boolean(api.getPeek('/api/courses/templates') && api.getPeek('/api/courses/exercises'));
    if (!hasCache) setLoading(true);
    try {
      const [tRes, eRes] = await Promise.all([
        api.get<{ templates: CourseTemplate[] }>('/api/courses/templates'),
        api.get<{ exercises: ExerciseLibraryItem[] }>('/api/courses/exercises'),
      ]);
      setTemplates(tRes.templates);
      setExercises(eRes.exercises);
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
    setTplGoal('Muscle Gain');
    setTplLevel('Intermediate');
    setTplDescription('');
    setTplCardio('');
    setTplDays([
      {
        dayNumber: 1,
        title: isKu ? 'ڕۆژی ١: بەشی سەرەوەی لەش' : 'Day 1: Upper Body',
        focus: isKu ? 'سنگ، پشت، شان' : 'Chest, Back, Shoulders',
        warmup: isKu ? '٥ خولەک کاردیۆ و گەرمکردنی شان' : '5 min cardio + shoulder warmup',
        exercises: [],
      },
    ]);
    setTplModalOpen(true);
  };

  const openEditTemplate = (tpl: CourseTemplate) => {
    setEditingTpl(tpl);
    setTplTitle(tpl.title);
    setTplGoal(tpl.goal);
    setTplLevel(tpl.level);
    setTplDescription(tpl.description);
    setTplCardio(tpl.cardio_notes);
    setTplDays(tpl.days || []);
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
        level: tplLevel,
        daysPerWeek: tplDays.length || 1,
        description: tplDescription,
        cardioNotes: tplCardio,
        days: tplDays,
      };
      if (editingTpl) {
        await api.put(`/api/courses/templates/${editingTpl.id}`, payload);
        notify(isKu ? 'نموونەی کۆرس نوێکرایەوە!' : 'Course template updated!', 'success');
      } else {
        await api.post('/api/courses/templates', payload);
        notify(isKu ? 'نموونەی کۆرسی نوێ پاشەکەوتکرا!' : 'New course template saved!', 'success');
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
      message: isKu ? 'ئەم نموونەی کۆرسە بسڕدرێتەوە؟' : 'Delete this course template?',
      confirmLabel: t.actions.delete,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/courses/templates/${id}`);
      notify(isKu ? 'نموونەی کۆرس سڕایەوە.' : 'Course template deleted.', 'info');
      void loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleAddExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExName.trim()) return;
    try {
      await api.post('/api/courses/exercises', {
        name: newExName,
        muscleGroup: newExMuscle,
        equipment: newExEquip,
        defaultSets: newExSets,
        defaultReps: newExReps,
        defaultRest: newExRest,
        cues: newExCues,
      });
      setNewExName('');
      setNewExCues('');
      notify(isKu ? 'ڕاهێنان زیادکرا!' : 'Exercise added to master database!', 'success');
      void loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteExercise = async (id: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم ڕاهێنانە بسڕدرێتەوە؟' : 'Remove this exercise?',
      confirmLabel: t.actions.delete,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/courses/exercises/${id}`);
      notify(isKu ? 'ڕاهێنان سڕایەوە.' : 'Exercise removed.', 'info');
      void loadData();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const filteredExercises = exercises.filter((ex) => {
    const matchMuscle = exMuscleFilter === 'All' || ex.muscle_group === exMuscleFilter;
    const matchText =
      !exSearch.trim() ||
      ex.name.toLowerCase().includes(exSearch.toLowerCase()) ||
      ex.equipment.toLowerCase().includes(exSearch.toLowerCase());
    return matchMuscle && matchText;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
            {t.courses.title}
          </h1>
          <p className="mt-1 text-sm text-[#6B7974] dark:text-[#8E9C97]">{t.courses.subtitle}</p>
        </div>

        <button type="button" onClick={openNewTemplate} className="btn-primary">
          <Plus className="h-4 w-4" />
          {t.courses.newTemplate}
        </button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setSubTab('templates')}
          className={subTab === 'templates' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
        >
          {t.courses.templatesTab} ({templates.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('exercises')}
          className={subTab === 'exercises' ? 'btn-primary btn-sm' : 'btn-secondary btn-sm'}
        >
          {t.courses.exercisesTab} ({exercises.length})
        </button>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-[#E5E8E2] dark:bg-white/10" />
      ) : subTab === 'templates' ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((tpl) => (
            <div key={tpl.id} className="calm-card flex flex-col justify-between p-6">
              <div>
                <div className="flex items-start gap-3">
                  <div className="rounded-2xl bg-teal-50 p-2.5 text-teal-700 dark:bg-teal-950/60 dark:text-teal-400">
                    <Dumbbell className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#17201D] dark:text-white">
                      <span dir="auto">{tpl.title}</span>
                    </h3>
                    <div className="text-xs text-[#6B7974]">
                      {tpl.days_per_week} {isKu ? 'ڕۆژ/هەفتە' : 'Days/Wk'} · {translateLevel(tpl.level, lang)} ·{' '}
                      {translateGoal(tpl.goal, lang)}
                    </div>
                  </div>
                </div>

                {tpl.description && (
                  <p className="mt-3 text-xs leading-relaxed text-[#55635E] dark:text-[#A3B1AC]">
                    <span dir="auto">{tpl.description}</span>
                  </p>
                )}

                <div className="mt-4 space-y-1.5">
                  {tpl.days.map((d) => (
                    <div key={d.dayNumber} className="calm-surface flex items-center justify-between px-3 py-2 text-xs">
                      <span className="truncate font-semibold text-[#2A3531] dark:text-[#E2E8E5]">
                        <span dir="auto">{d.title}</span>
                      </span>
                      <span className="font-mono-num shrink-0 text-[11px] text-[#7D8A85]">
                        {d.exercises.length}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#EAECE8] pt-3.5 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => openEditTemplate(tpl)}
                  className="btn-primary btn-sm"
                >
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
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <form onSubmit={handleAddExercise} className="calm-card p-6">
            <h3 className="mb-3 text-sm font-bold text-[#17201D] dark:text-white">
              {isKu ? 'زیادکردنی ڕاهێنان بۆ کتێبخانە' : 'Add Exercise to Master Library'}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="lg:col-span-2">
                <input
                  type="text"
                  required
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                  placeholder={isKu ? 'ناوی ڕاهێنان...' : 'Exercise name'}
                  className="calm-input calm-input-sm"
                />
              </div>
              <select value={newExMuscle} onChange={(e) => setNewExMuscle(e.target.value)} className="calm-input calm-input-sm">
                {['Chest', 'Back', 'Shoulders', 'Legs', 'Glutes', 'Biceps', 'Triceps', 'Core', 'Cardio', 'Full Body'].map(
                  (m) => (
                    <option key={m} value={m}>
                      {translateMuscle(m, lang)}
                    </option>
                  ),
                )}
              </select>
              <select value={newExEquip} onChange={(e) => setNewExEquip(e.target.value)} className="calm-input calm-input-sm">
                {['Barbell', 'Dumbbell', 'Machine', 'Cable', 'Bodyweight', 'Cardio', 'Other'].map((eq) => (
                  <option key={eq} value={eq}>
                    {translateEquipment(eq, lang)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-1.5">
                <input type="text" value={newExSets} onChange={(e) => setNewExSets(e.target.value)} placeholder={isKu ? 'سێت' : 'Sets'} className="calm-input calm-input-sm font-mono-num !px-2 text-center" />
                <input type="text" value={newExReps} onChange={(e) => setNewExReps(e.target.value)} placeholder={isKu ? 'دووبارە' : 'Reps'} className="calm-input calm-input-sm font-mono-num !px-2 text-center" />
                <input type="text" value={newExRest} onChange={(e) => setNewExRest(e.target.value)} placeholder={isKu ? 'پشوو' : 'Rest'} className="calm-input calm-input-sm font-mono-num !px-2 text-center" />
              </div>
              <button type="submit" className="btn-primary btn-sm">
                <Plus className="h-3.5 w-3.5" /> {isKu ? 'زیادکردن' : 'Add Exercise'}
              </button>
            </div>
            <input
              type="text"
              value={newExCues}
              onChange={(e) => setNewExCues(e.target.value)}
              placeholder={isKu ? 'ڕێنمایی شێوازی جوڵە (ئارەزوومەندانە)...' : 'Optional form cues / instructions...'}
              className="calm-input calm-input-sm mt-2.5"
            />
          </form>

          <div className="calm-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAECE8] p-4 dark:border-white/[0.06]">
              <div className="relative min-w-[240px] flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B9893]" />
                <input
                  type="text"
                  value={exSearch}
                  onChange={(e) => setExSearch(e.target.value)}
                  placeholder={isKu ? 'گەڕان لە ڕاهێنانەکان...' : 'Search exercises...'}
                  className="calm-input calm-input-sm ps-9 pe-8"
                />
                {exSearch && (
                  <button
                    type="button"
                    onClick={() => setExSearch('')}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#7D8A85] hover:text-[#17201D]"
                    aria-label="Clear exercise search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <select
                value={exMuscleFilter}
                onChange={(e) => setExMuscleFilter(e.target.value)}
                className="calm-input calm-input-sm !w-auto font-semibold"
              >
                <option value="All">{isKu ? 'هەموو ماسولکەکان' : 'All Muscles'}</option>
                {Array.from(new Set(exercises.map((e) => e.muscle_group))).map((m) => (
                  <option key={m} value={m}>
                    {translateMuscle(m, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-[#F8FAF7] text-[11px] text-[#6B7974] uppercase dark:bg-white/[0.02]">
                  <tr>
                    <th className="px-5 py-3">{isKu ? 'ڕاهێنان' : 'Exercise'}</th>
                    <th className="px-3 py-3">{isKu ? 'ماسولکە' : 'Muscle'}</th>
                    <th className="px-3 py-3">{isKu ? 'ئامێر' : 'Equipment'}</th>
                    <th className="px-3 py-3">{isKu ? 'بنەڕەت' : 'Default'}</th>
                    <th className="px-3 py-3">{isKu ? 'ڕێنمایی' : 'Cues'}</th>
                    <th className="px-3 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EC] dark:divide-white/[0.05]">
                  {filteredExercises.map((ex) => (
                    <tr key={ex.id}>
                      <td className="px-5 py-3 font-semibold text-[#17201D] dark:text-white">
                        <span dir="auto">{ex.name}</span>
                      </td>
                      <td className="px-3 py-3">{translateMuscle(ex.muscle_group, lang)}</td>
                      <td className="px-3 py-3 text-[#6B7974]">{translateEquipment(ex.equipment, lang)}</td>
                      <td className="font-mono-num px-3 py-3">
                        <span dir="ltr" className="inline-block">
                          {ex.default_sets}x{ex.default_reps} ({ex.default_rest})
                        </span>
                      </td>
                      <td className="max-w-xs truncate px-3 py-3 text-[#6B7974]">
                        <span dir="auto">{ex.cues || '-'}</span>
                      </td>
                      <td className="px-3 py-3 text-end">
                        <button
                          type="button"
                          onClick={() => void handleDeleteExercise(ex.id)}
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
            ? `${isKu ? 'دەستکاری نموونەی کۆرس' : 'Edit Course Template'} · ${editingTpl.title}`
            : t.courses.newTemplate
        }
        maxWidthClass="max-w-5xl"
      >
        <form onSubmit={handleSaveTemplate} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ناونیشانی نموونە *' : 'Template Title *'}</label>
              <input type="text" required value={tplTitle} onChange={(e) => setTplTitle(e.target.value)} className="calm-input font-bold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ئامانج' : 'Goal'}</label>
              <input type="text" value={tplGoal} onChange={(e) => setTplGoal(e.target.value)} className="calm-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ئاست' : 'Level'}</label>
              <select value={tplLevel} onChange={(e) => setTplLevel(e.target.value)} className="calm-input">
                <option value="Beginner">{translateLevel('Beginner', lang)}</option>
                <option value="Intermediate">{translateLevel('Intermediate', lang)}</option>
                <option value="Advanced">{translateLevel('Advanced', lang)}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input type="text" value={tplDescription} onChange={(e) => setTplDescription(e.target.value)} placeholder={isKu ? 'وەسفی کورت...' : 'Description...'} className="calm-input !text-xs" />
            <input type="text" value={tplCardio} onChange={(e) => setTplCardio(e.target.value)} placeholder={isKu ? 'ڕێنمایی کاردیۆ...' : 'Default Cardio Prescription...'} className="calm-input !text-xs" />
          </div>

          {tplModalOpen && (
            <Suspense fallback={<div className="h-32 animate-pulse rounded-2xl bg-[#E4E8E2] dark:bg-white/10" />}>
              <CourseDaysEditor days={tplDays} onChange={setTplDays} exercises={exercises} />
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
