import React, { useState } from 'react';
import { Dumbbell, Languages, Moon, ShieldCheck, Sun } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AdminUser, GymBranding, IntakeQuestionDef } from '../types';

export const SetupPage: React.FC = () => {
  const { lang, setLang, t, darkMode, toggleDarkMode, setSessionState, notify } = useAuth();
  const [gymName, setGymName] = useState('ZRNG GYM');
  const [gymTagline, setGymTagline] = useState('Performance Coaching & Nutrition Lab');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('owner');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [includeStarterLibrary, setIncludeStarterLibrary] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !username.trim() || password.length < 6) {
      notify(
        lang === 'ku'
          ? 'تکایە ناو، ناوی بەکارهێنەر و وشەی نهێنی (لانیکەم ٦ پیت) بنووسە.'
          : 'Please enter your name, username, and a password of at least 6 characters.',
        'error',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{
        admin: AdminUser;
        gym: GymBranding;
        intakeQuestions: IntakeQuestionDef[];
      }>('/api/auth/setup', {
        gymName,
        gymTagline,
        fullName,
        username,
        email,
        password,
        includeStarterLibrary,
      });

      api.invalidateCache();
      setSessionState({
        admin: res.admin,
        gym: res.gym,
        intakeQuestions: res.intakeQuestions,
        needsSetup: false,
      });
      notify(lang === 'ku' ? 'سیستەمی جیم بە سەرکەوتوویی دروستکرا!' : 'Gym workspace created! Welcome.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#EEF1EC] px-4 py-10 dark:bg-[#121715]">
      <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(15,118,110,0.09),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(45,212,191,0.08),transparent_70%)]" />

      <div className="relative z-10 mb-5 flex w-full max-w-lg items-center justify-end gap-2">
        <div className="inline-flex items-center rounded-xl border border-[#D8DFD6] bg-white p-0.5 shadow-2xs dark:border-white/10 dark:bg-[#191F1D]">
          <Languages className="ms-2 me-1 h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              lang === 'en' ? 'bg-teal-700 text-white' : 'text-[#5C6964] dark:text-[#8E9C97]'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang('ku')}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
              lang === 'ku' ? 'bg-teal-700 text-white' : 'text-[#5C6964] dark:text-[#8E9C97]'
            }`}
          >
            KU
          </button>
        </div>

        <button
          type="button"
          onClick={toggleDarkMode}
          className="rounded-xl border border-[#D8DFD6] bg-white p-2 text-[#5C6964] shadow-2xs transition hover:bg-[#F3F6F2] dark:border-white/10 dark:bg-[#191F1D] dark:text-[#A3B1AC]"
        >
          {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="calm-card relative z-10 w-full max-w-lg rounded-3xl p-8">
        <div className="mb-6 flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-teal-50 shadow-md shadow-teal-700/15 dark:bg-teal-600">
            <Dumbbell className="h-6 w-6 stroke-[2.2]" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
              {t.auth.setupTitle}
            </h1>
            <p className="text-xs text-[#6B7974] dark:text-[#8E9C97]">{t.auth.setupSubtitle}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                {t.auth.gymName}
              </label>
              <input
                type="text"
                required
                value={gymName}
                onChange={(e) => setGymName(e.target.value)}
                className="calm-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                {t.auth.gymTagline}
              </label>
              <input
                type="text"
                value={gymTagline}
                onChange={(e) => setGymTagline(e.target.value)}
                className="calm-input"
              />
            </div>
          </div>

          <div className="border-t border-[#EAECE8] pt-4 dark:border-white/[0.07]">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-teal-700 uppercase dark:text-teal-400">
              <ShieldCheck className="h-4 w-4" />
              {t.auth.ownerSection}
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {t.auth.ownerFullName}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Karwan Azad"
                  className="calm-input"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {t.auth.username}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="calm-input"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {t.auth.emailOptional}
                  </label>
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="coach@gym.com"
                    className="calm-input"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {t.auth.passwordMin6}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="calm-input"
                />
              </div>
            </div>
          </div>

          <label className="calm-surface flex cursor-pointer items-start gap-3 p-3.5 text-xs text-[#55635E] dark:text-[#A7B5B0]">
            <input
              type="checkbox"
              checked={includeStarterLibrary}
              onChange={(e) => setIncludeStarterLibrary(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-teal-700"
            />
            <span>
              <strong className="block text-[#1C2522] dark:text-white">{t.auth.includeLibraryTitle}</strong>
              {t.auth.includeLibraryDesc}
            </span>
          </label>

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? t.auth.initializing : t.auth.createOwnerBtn}
          </button>
        </form>
      </div>
    </div>
  );
};
