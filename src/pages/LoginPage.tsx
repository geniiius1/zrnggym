import React, { useState } from 'react';
import { Dumbbell, Languages, Lock, Moon, Sparkles, Sun, User } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AdminUser, GymBranding, IntakeQuestionDef } from '../types';

export const LoginPage: React.FC = () => {
  const { gym, demoMode, lang, setLang, t, darkMode, toggleDarkMode, setSessionState, notify } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const performLogin = async (u: string, p: string) => {
    setLoading(true);
    try {
      const res = await api.post<{
        admin: AdminUser;
        gym: GymBranding;
        intakeQuestions: IntakeQuestionDef[];
      }>('/api/auth/login', { username: u, password: p });
      api.invalidateCache();
      setSessionState({
        admin: res.admin,
        gym: res.gym,
        intakeQuestions: res.intakeQuestions,
      });
      notify(lang === 'ku' ? `بەخێربێیتەوە، ${res.admin.full_name}!` : `Welcome back, ${res.admin.full_name}!`, 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLogin(username, password);
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#EEF1EC] px-4 py-10 dark:bg-[#121715]">
      {/* Subtle calming ambient top glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(15,118,110,0.09),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(45,212,191,0.08),transparent_70%)]" />

      {/* Top Language & Theme Bar */}
      <div className="relative z-10 mb-6 flex w-full max-w-md items-center justify-end gap-2">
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

      <div className="relative z-10 w-full max-w-md space-y-5">
        <div className="calm-card rounded-3xl p-8">
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-teal-50 shadow-md shadow-teal-700/15 dark:bg-teal-600">
              <Dumbbell className="h-7 w-7 stroke-[2.2]" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#17201D] dark:text-white">{gym.gymName}</h1>
            <p className="mt-1 text-xs text-[#6B7974] dark:text-[#8E9C97]">{t.auth.loginTitle}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                {t.auth.adminUsername}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B9893]" />
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t.auth.adminUsername}
                  className="calm-input ps-10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                {t.auth.password}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8B9893]" />
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.password}
                  className="calm-input ps-10"
                />
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? t.auth.signingIn : t.auth.signInBtn}
            </button>
          </form>
        </div>

        {demoMode && (
          <div className="calm-card rounded-3xl border-amber-200/80 bg-amber-50/70 p-5 dark:border-amber-800/40 dark:bg-amber-950/25">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wider text-amber-800 uppercase dark:text-amber-300">
              <Sparkles className="h-4 w-4" />
              {t.auth.demoCredsTitle}
            </div>
            <p className="mb-3.5 text-xs leading-relaxed text-[#5C6964] dark:text-[#A3B1AC]">{t.auth.demoCredsDesc}</p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void performLogin('admin', 'admin123')}
                className="cursor-pointer rounded-2xl border border-amber-300/70 bg-white px-3.5 py-3 text-start shadow-2xs transition hover:border-teal-600 hover:bg-teal-50/40 dark:border-white/10 dark:bg-[#191F1D] dark:hover:border-teal-500"
              >
                <div className="text-xs font-bold text-teal-800 dark:text-teal-300">{t.auth.oneClickOwner}</div>
                <div className="font-mono-num mt-0.5 text-[11px] text-[#6B7974]" dir="ltr">
                  admin / admin123
                </div>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void performLogin('coach', 'coach2026')}
                className="cursor-pointer rounded-2xl border border-[#DCE1DA] bg-white px-3.5 py-3 text-start shadow-2xs transition hover:border-teal-600 hover:bg-teal-50/40 dark:border-white/10 dark:bg-[#191F1D] dark:hover:border-teal-500"
              >
                <div className="text-xs font-bold text-[#1C2522] dark:text-white">{t.auth.oneClickCoach}</div>
                <div className="font-mono-num mt-0.5 text-[11px] text-[#6B7974]" dir="ltr">
                  coach / coach2026
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
