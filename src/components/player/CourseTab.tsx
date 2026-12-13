import React, { Suspense, lazy, useEffect, useState } from 'react';
import { CheckCircle2, Dumbbell, Plus, Printer, Save, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type {
  CourseDay,
  CourseTemplate,
  ExerciseLibraryItem,
  PlayerCourse,
  PlayerSummary,
} from '../../types';
import { formatDateShort } from '../../utils/format';
import { CourseDaysEditor } from '../CourseDaysEditor';

const PrintPlanModal = lazy(() =>
  import('../PrintPlanModal').then((m) => ({ default: m.PrintPlanModal })),
);

interface CourseTabProps {
  player: PlayerSummary;
  courses: PlayerCourse[];
  onUpdated: () => void;
}

export const CourseTab: React.FC<CourseTabProps> = ({ player, courses, onUpdated }) => {
  const { lang, notify, confirmAction } = useAuth();
  const isKu = lang === 'ku';

  const [templates, setTemplates] = useState<CourseTemplate[]>(() => {
    const peek = api.getPeek<{ templates: CourseTemplate[] }>('/api/courses/templates');
    return peek?.templates || [];
  });
  const [exercises, setExercises] = useState<ExerciseLibraryItem[]>(() => {
    const peek = api.getPeek<{ exercises: ExerciseLibraryItem[] }>('/api/courses/exercises');
    return peek?.exercises || [];
  });
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(() => {
    const peek = api.getPeek<{ templates: CourseTemplate[] }>('/api/courses/templates');
    return peek?.templates[0] ? String(peek.templates[0].id) : '';
  });
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(
    courses.find((c) => c.is_active === 1)?.id ?? courses[0]?.id ?? null,
  );
  const [printOpen, setPrintOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState(player.goal || 'Muscle Gain');
  const [level, setLevel] = useState('Intermediate');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [durationWeeks, setDurationWeeks] = useState('8');
  const [cardioNotes, setCardioNotes] = useState('');
  const [coachNotes, setCoachNotes] = useState('');
  const [days, setDays] = useState<CourseDay[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get<{ templates: CourseTemplate[] }>('/api/courses/templates'),
      api.get<{ exercises: ExerciseLibraryItem[] }>('/api/courses/exercises'),
    ])
      .then(([tRes, eRes]) => {
        setTemplates(tRes.templates);
        setExercises(eRes.exercises);
        if (tRes.templates[0]) setSelectedTemplateId(String(tRes.templates[0].id));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const active = courses.find((c) => c.id === selectedCourseId) || courses.find((c) => c.is_active === 1) || courses[0];
    if (active) {
      setSelectedCourseId(active.id);
      setTitle(active.title);
      setGoal(active.goal || player.goal || 'Muscle Gain');
      setLevel(active.level || 'Intermediate');
      setStartDate(active.start_date || new Date().toISOString().slice(0, 10));
      setDurationWeeks(String(active.duration_weeks || 8));
      setCardioNotes(active.cardio_notes || '');
      setCoachNotes(active.coach_notes || '');
      setDays(active.days || []);
    } else {
      setSelectedCourseId(null);
    }
  }, [courses, player.goal, selectedCourseId]);

  const currentCourse = courses.find((c) => c.id === selectedCourseId) || null;

  const handleAssignFromTemplate = async () => {
    if (!selectedTemplateId) return;
    setSaving(true);
    try {
      const res = await api.post<{ course: PlayerCourse }>(
        `/api/courses/player/${player.id}/from-template/${selectedTemplateId}`,
      );
      setSelectedCourseId(res.course.id);
      notify(isKu ? 'کۆرس دانرا.' : 'Course assigned.', 'success');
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
      const res = await api.post<{ course: PlayerCourse }>(`/api/courses/player/${player.id}`, {
        title: `${firstName} · ${isKu ? 'کۆرسی تایبەت' : 'Custom Course'}`,
        goal: player.goal,
        level: 'Intermediate',
        daysPerWeek: 3,
        durationWeeks: 8,
        days: [
          {
            dayNumber: 1,
            title: isKu ? 'ڕۆژی ١: ڕاهێنان' : 'Day 1: Training Session',
            focus: '',
            warmup: isKu ? '٥ خولەک کاردیۆ و گەرمکردن' : '5 min cardio + mobility',
            exercises: [],
          },
        ],
      });
      setSelectedCourseId(res.course.id);
      notify(isKu ? 'کۆرسی نوێ دروستکرا.' : 'Custom course created.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCourse = async () => {
    if (!currentCourse) return;
    setSaving(true);
    try {
      await api.put(`/api/courses/player/${player.id}/${currentCourse.id}`, {
        title,
        goal,
        level,
        daysPerWeek: days.length || 1,
        startDate,
        durationWeeks: Number(durationWeeks) || 8,
        cardioNotes,
        coachNotes,
        days,
      });
      notify(isKu ? 'کۆرس پاشەکەوتکرا.' : 'Course saved.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSetActive = async (courseId: number) => {
    try {
      await api.put(`/api/courses/player/${player.id}/${courseId}`, { isActive: true });
      notify(isKu ? 'کۆرس کرایە چالاک.' : 'Set as active course.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteCourse = async (courseId: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم کۆرسە بسڕدرێتەوە؟' : 'Delete this course?',
      confirmLabel: isKu ? 'سڕینەوە' : 'Delete',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/courses/player/${player.id}/${courseId}`);
      setSelectedCourseId(null);
      notify(isKu ? 'کۆرس سڕایەوە.' : 'Course deleted.', 'info');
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
            <Dumbbell className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            {isKu ? 'کۆرسی جیم' : 'GYM Course'}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="calm-input calm-input-sm !w-auto font-semibold"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({t.days_per_week}d)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving || !selectedTemplateId}
              onClick={handleAssignFromTemplate}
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

        {courses.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#EAECE8] pt-3 dark:border-white/[0.06]">
            {courses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCourseId(c.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                  c.id === currentCourse?.id
                    ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                    : 'border-[#DCE1DA] bg-[#F5F7F4] text-[#55635E] hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-[#A3B1AC]'
                }`}
              >
                {c.is_active === 1 && <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />}
                {c.title} · {formatDateShort(c.start_date, lang)}
              </button>
            ))}
          </div>
        )}
      </div>

      {!currentCourse ? (
        <div className="calm-card border-dashed p-12 text-center text-sm text-[#6B7974]">
          {isKu ? 'هێشتا کۆرس دانەنراوە.' : 'No GYM course assigned yet.'}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="calm-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              {currentCourse.is_active === 1 ? (
                <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                  {isKu ? 'چالاک' : 'Active'}
                </span>
              ) : (
                <button type="button" onClick={() => void handleSetActive(currentCourse.id)} className="btn-secondary btn-sm">
                  {isKu ? 'بیکە بە چالاک' : 'Set Active'}
                </button>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setPrintOpen(true)} className="btn-secondary btn-sm">
                  <Printer className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                  {isKu ? 'PDF / کۆپی' : 'PDF / Copy'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteCourse(currentCourse.id)}
                  className="inline-flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-xl border border-rose-200 text-rose-700 transition hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-300 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button type="button" disabled={saving} onClick={handleSaveCourse} className="btn-primary btn-sm">
                  <Save className="h-3.5 w-3.5" />
                  {saving ? '...' : isKu ? 'پاشەکەوت' : 'Save'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="lg:col-span-2">
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="calm-input font-bold" />
              </div>
              <input type="text" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder={isKu ? 'ئامانج' : 'Goal'} className="calm-input" />
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="calm-input" />
              <div className="grid grid-cols-2 gap-2">
                <select value={level} onChange={(e) => setLevel(e.target.value)} className="calm-input !text-xs">
                  <option value="Beginner">{isKu ? 'سەرەتایی' : 'Beginner'}</option>
                  <option value="Intermediate">{isKu ? 'مامناوەند' : 'Intermediate'}</option>
                  <option value="Advanced">{isKu ? 'پێشکەوتوو' : 'Advanced'}</option>
                </select>
                <input type="number" value={durationWeeks} onChange={(e) => setDurationWeeks(e.target.value)} className="calm-input font-mono-num" title="Weeks" />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <textarea
                rows={2}
                value={cardioNotes}
                onChange={(e) => setCardioNotes(e.target.value)}
                placeholder={isKu ? 'ڕێنمایی کاردیۆ...' : 'Cardio & steps...'}
                className="calm-input !text-xs"
              />
              <textarea
                rows={2}
                value={coachNotes}
                onChange={(e) => setCoachNotes(e.target.value)}
                placeholder={isKu ? 'تێبینی ڕاهێنەر...' : 'Coach notes...'}
                className="calm-input !text-xs"
              />
            </div>
          </div>

          <CourseDaysEditor days={days} onChange={setDays} exercises={exercises} />
        </div>
      )}

      {currentCourse && printOpen && (
        <Suspense fallback={null}>
          <PrintPlanModal
            open={printOpen}
            onClose={() => setPrintOpen(false)}
            player={player}
            type="course"
            course={{
              ...currentCourse,
              title,
              goal,
              level,
              days_per_week: days.length || 1,
              start_date: startDate,
              duration_weeks: Number(durationWeeks) || 8,
              cardio_notes: cardioNotes,
              coach_notes: coachNotes,
              days,
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
