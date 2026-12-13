import React from 'react';
import { useAuth } from '../context/AuthContext';
import { translateGoal, translateStatus } from '../i18n/translations';

export const StatusBadge: React.FC<{ status: string; forceLight?: boolean }> = ({ status, forceLight }) => {
  const { lang } = useAuth();
  const styles: Record<string, string> = forceLight
    ? {
        Active: 'bg-teal-50 text-teal-800 border-teal-200/80',
        'Intake Pending': 'bg-amber-50 text-amber-800 border-amber-200/80',
        'Needs Update': 'bg-orange-50 text-orange-800 border-orange-200/80',
        Paused: 'bg-stone-100 text-stone-700 border-stone-200',
        Completed: 'bg-sky-50 text-sky-800 border-sky-200/80',
      }
    : {
        Active:
          'bg-teal-50 text-teal-800 border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/60',
        'Intake Pending':
          'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
        'Needs Update':
          'bg-orange-50 text-orange-800 border-orange-200/80 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/60',
        Paused:
          'bg-stone-100 text-stone-700 border-stone-200 dark:bg-white/10 dark:text-stone-300 dark:border-white/10',
        Completed:
          'bg-sky-50 text-sky-800 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
      };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[status] || styles.Paused
      }`}
    >
      {translateStatus(status, lang)}
    </span>
  );
};

export const GoalBadge: React.FC<{ goal: string; forceLight?: boolean }> = ({ goal, forceLight }) => {
  const { lang } = useAuth();
  const styles: Record<string, string> = forceLight
    ? {
        'Fat Loss': 'bg-rose-50/90 text-rose-700 border-rose-200/70',
        'Muscle Gain': 'bg-indigo-50/90 text-indigo-700 border-indigo-200/70',
        'Body Recomp': 'bg-emerald-50/90 text-emerald-700 border-emerald-200/70',
        Strength: 'bg-violet-50/90 text-violet-700 border-violet-200/70',
        Athletic: 'bg-cyan-50/90 text-cyan-700 border-cyan-200/70',
      }
    : {
        'Fat Loss':
          'bg-rose-50/80 text-rose-700 border-rose-200/70 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50',
        'Muscle Gain':
          'bg-indigo-50/80 text-indigo-700 border-indigo-200/70 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900/50',
        'Body Recomp':
          'bg-emerald-50/80 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50',
        Strength:
          'bg-violet-50/80 text-violet-700 border-violet-200/70 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-900/50',
        Athletic:
          'bg-cyan-50/80 text-cyan-700 border-cyan-200/70 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-900/50',
      };

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-[11px] font-medium ${
        styles[goal] ||
        (forceLight
          ? 'bg-stone-100 text-stone-700 border-stone-200'
          : 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-white/10 dark:text-stone-300 dark:border-white/10')
      }`}
    >
      {translateGoal(goal, lang)}
    </span>
  );
};
