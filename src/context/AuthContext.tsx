import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { api } from '../api/client';
import {
  DEFAULT_INTAKE_QUESTIONS_EN,
  DEFAULT_INTAKE_QUESTIONS_KU,
  type Language,
  TRANSLATIONS,
  translateApiError,
  type Translations,
} from '../i18n/translations';
import type { AdminUser, GymBranding, IntakeQuestionDef } from '../types';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
}

interface AuthContextValue {
  loading: boolean;
  needsSetup: boolean;
  demoMode: boolean;
  admin: AdminUser | null;
  gym: GymBranding;
  intakeQuestions: IntakeQuestionDef[];
  displayQuestions: IntakeQuestionDef[];
  lang: Language;
  setLang: (l: Language) => void;
  t: Translations;
  darkMode: boolean;
  toggleDarkMode: () => void;
  refreshAuth: () => Promise<void>;
  setSessionState: (data: {
    admin: AdminUser | null;
    gym?: GymBranding;
    intakeQuestions?: IntakeQuestionDef[];
    needsSetup?: boolean;
  }) => void;
  logout: () => Promise<void>;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  confirmAction: (opts: string | ConfirmOptions) => Promise<boolean>;
}

const DEFAULT_GYM: GymBranding = {
  gymName: 'ZRNG GYM',
  gymTagline: 'Performance Coaching & Nutrition Lab',
  gymPhone: '',
  gymSocial: '@zrnggym',
  gymAddress: '',
};

// Standard English prefixes to detect untouched default questions for automatic KU translation
const ENGLISH_DEFAULT_STARTS = [
  'What is your main fitness goal',
  'What is your daily job',
  'How many hours do you sleep',
  'How would you rate your daily stress',
  'What is your past gym',
  'Do you have any current or past joint',
  'Do you have any diagnosed medical',
  'Are you currently taking any prescribed',
  'Do you ever feel dizziness',
  'Are there any specific exercises',
  'How many days per week can you commit',
  'How long can each workout be',
  'Where will you train',
  'Which muscle groups',
  'Do you currently do cardio',
  'Describe a typical day of eating',
  'Do you have any food allergies',
  'What healthy foods do you genuinely',
  'How much water, coffee',
  'Who prepares your meals',
  'Do you take any supplements now',
  'What food & supplement budget',
  'What has been your biggest obstacle',
  'Do you have a special upcoming event',
  'How committed are you',
];

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [gym, setGym] = useState<GymBranding>(DEFAULT_GYM);
  const [intakeQuestions, setIntakeQuestions] = useState<IntakeQuestionDef[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const confirmResolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('zrng_lang');
      return saved === 'en' ? 'en' : 'ku';
    } catch {
      return 'ku';
    }
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('zrng_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem('zrng_lang', next);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang === 'ku' ? 'ckb' : 'en';
    root.dir = lang === 'ku' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('zrng_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    const suffix = lang === 'ku' ? 'سیستەمی ڕاهێنان و خۆراک' : 'Coaching & Nutrition Studio';
    document.title = `${gym.gymName || 'ZRNG GYM'} · ${suffix}`;
  }, [gym.gymName, lang]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const displayQuestions = useMemo(() => {
    return intakeQuestions.map((q, idx) => {
      const enPrefix = ENGLISH_DEFAULT_STARTS[idx];
      const kuDef = DEFAULT_INTAKE_QUESTIONS_KU[idx];
      const enDef = DEFAULT_INTAKE_QUESTIONS_EN[idx];
      if (lang === 'ku' && enPrefix && kuDef && q.label.startsWith(enPrefix)) {
        return kuDef;
      }
      if (lang === 'en' && enDef && kuDef && q.label === kuDef.label) {
        return enDef;
      }
      return q;
    });
  }, [intakeQuestions, lang]);

  const notify = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      const localizedMessage = type === 'error' ? translateApiError(message, lang) : message;
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, type, message: localizedMessage }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    [lang],
  );

  const refreshAuth = useCallback(async () => {
    try {
      const data = await api.get<{
        needsSetup: boolean;
        demoMode: boolean;
        admin: AdminUser | null;
        gym: GymBranding;
        intakeQuestions: IntakeQuestionDef[];
      }>('/api/auth/status');
      setNeedsSetup(data.needsSetup);
      setDemoMode(data.demoMode);
      setAdmin(data.admin);
      if (data.gym) setGym(data.gym);
      if (data.intakeQuestions) setIntakeQuestions(data.intakeQuestions);
    } catch {
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const setSessionState = useCallback(
    (data: {
      admin: AdminUser | null;
      gym?: GymBranding;
      intakeQuestions?: IntakeQuestionDef[];
      needsSetup?: boolean;
    }) => {
      setAdmin(data.admin);
      if (data.gym) setGym(data.gym);
      if (data.intakeQuestions) setIntakeQuestions(data.intakeQuestions);
      if (data.needsSetup !== undefined) setNeedsSetup(data.needsSetup);
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout');
    } finally {
      api.invalidateCache();
      setAdmin(null);
    }
  }, []);

  const resolveConfirm = useCallback((accepted: boolean) => {
    confirmResolverRef.current?.(accepted);
    confirmResolverRef.current = null;
    setConfirmState(null);
  }, []);

  const confirmAction = useCallback((opts: string | ConfirmOptions): Promise<boolean> => {
    const normalized: ConfirmOptions = typeof opts === 'string' ? { message: opts, tone: 'danger' } : opts;
    if (confirmResolverRef.current) {
      confirmResolverRef.current(false);
    }
    setConfirmState(normalized);
    return new Promise<boolean>((resolve) => {
      confirmResolverRef.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (!confirmState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        resolveConfirm(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmState, resolveConfirm]);

  return (
    <AuthContext.Provider
      value={{
        loading,
        needsSetup,
        demoMode,
        admin,
        gym,
        intakeQuestions,
        displayQuestions,
        lang,
        setLang,
        t: TRANSLATIONS[lang],
        darkMode,
        toggleDarkMode,
        refreshAuth,
        setSessionState,
        logout,
        notify,
        confirmAction,
      }}
    >
      {children}
      {/* Sleek Studio Confirm Dialog */}
      {confirmState && (
        <div
          className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-[#101513]/55 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) resolveConfirm(false);
          }}
        >
          <div className="calm-card animate-panel-in w-full max-w-md rounded-3xl p-6">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                  confirmState.tone === 'warning'
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : confirmState.tone === 'primary'
                      ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-extrabold text-[#17201D] dark:text-white">
                  {confirmState.title || (lang === 'ku' ? 'دڵنیاکردنەوە' : 'Confirm Action')}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#55635E] dark:text-[#9FAEA8]">
                  {confirmState.message}
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button type="button" onClick={() => resolveConfirm(false)} className="btn-secondary btn-sm">
                {TRANSLATIONS[lang].actions.cancel}
              </button>
              <button
                type="button"
                onClick={() => resolveConfirm(true)}
                className={`inline-flex h-[36px] cursor-pointer items-center justify-center rounded-xl px-4 text-xs font-bold text-white shadow-xs transition active:scale-[0.985] ${
                  confirmState.tone === 'warning'
                    ? 'bg-amber-600 hover:bg-amber-500'
                    : confirmState.tone === 'primary'
                      ? 'bg-[#0F6D66] hover:bg-[#127C74] dark:bg-teal-600 dark:hover:bg-teal-500'
                      : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {confirmState.confirmLabel || (lang === 'ku' ? 'بەڵێ، دڵنیام' : 'Confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Calm Toast Notifications */}
      <div className="no-print fixed end-5 bottom-5 z-50 flex max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-panel-in flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg backdrop-blur-md transition-all ${
              toast.type === 'error'
                ? 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/95 dark:text-rose-100'
                : toast.type === 'info'
                  ? 'border-sky-200 bg-sky-50/95 text-sky-900 dark:border-sky-900/70 dark:bg-sky-950/95 dark:text-sky-100'
                  : 'border-teal-200 bg-teal-50/95 text-teal-950 dark:border-teal-800/70 dark:bg-teal-950/95 dark:text-teal-100'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : toast.type === 'info' ? (
              <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
            )}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
              className="rounded-lg p-0.5 opacity-60 transition hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
