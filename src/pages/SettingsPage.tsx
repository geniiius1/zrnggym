import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  ClipboardList,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  Save,
  Upload,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { GymBranding, IntakeQuestionDef } from '../types';

type SettingsTab = 'branding' | 'questions' | 'backup';

export const SettingsPage: React.FC = () => {
  const { admin, gym, intakeQuestions, demoMode, lang, t, refreshAuth, notify, confirmAction } = useAuth();
  const isOwner = admin?.role === 'owner';
  const isKu = lang === 'ku';

  const [subTab, setSubTab] = useState<SettingsTab>('branding');
  const [gymName, setGymName] = useState(gym.gymName);
  const [gymTagline, setGymTagline] = useState(gym.gymTagline);
  const [gymPhone, setGymPhone] = useState(gym.gymPhone);
  const [gymSocial, setGymSocial] = useState(gym.gymSocial);
  const [gymAddress, setGymAddress] = useState(gym.gymAddress);
  const [savingBranding, setSavingBranding] = useState(false);

  const [questions, setQuestions] = useState<IntakeQuestionDef[]>(intakeQuestions);
  const [savingQs, setSavingQs] = useState(false);

  const [dataDir, setDataDir] = useState(() => api.getPeek<{ dataDir: string }>('/api/settings')?.dataDir || '');
  const [restoring, setRestoring] = useState(false);
  const [restoringDb, setRestoringDb] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const restoreDbInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setGymName(gym.gymName);
    setGymTagline(gym.gymTagline);
    setGymPhone(gym.gymPhone);
    setGymSocial(gym.gymSocial);
    setGymAddress(gym.gymAddress);
    setQuestions(intakeQuestions);
  }, [gym, intakeQuestions]);

  useEffect(() => {
    api
      .get<{ dataDir: string }>('/api/settings')
      .then((res) => setDataDir(res.dataDir))
      .catch(() => {});
  }, []);

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBranding(true);
    try {
      await api.put<{ gym: GymBranding }>('/api/settings/branding', {
        gymName,
        gymTagline,
        gymPhone,
        gymSocial,
        gymAddress,
      });
      await refreshAuth();
      notify(isKu ? 'زانیاری جیم پاشەکەوتکرا.' : 'Gym branding updated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingBranding(false);
    }
  };

  const handleSaveQuestions = async () => {
    setSavingQs(true);
    try {
      await api.put('/api/settings/questions', { questions });
      await refreshAuth();
      notify(isKu ? '٢٥ پرسیار پاشەکەوتکران.' : 'Saved 25 questions.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingQs(false);
    }
  };

  const handleResetQuestions = async () => {
    const ok = await confirmAction({
      message: isKu ? 'هەموو ٢٥ پرسیارەکە بگەڕێندرێتەوە بۆ بنەڕەت؟' : 'Reset all 25 questions to defaults?',
      tone: 'warning',
      confirmLabel: isKu ? 'گەڕاندنەوە' : 'Reset',
    });
    if (!ok) return;
    try {
      await api.post('/api/settings/questions/reset');
      await refreshAuth();
      notify(isKu ? 'گەڕێندرانەوە بۆ بنەڕەت.' : 'Questions reset.', 'info');
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleImportBackup = async (file: File) => {
    const ok = await confirmAction({
      message: isKu
        ? 'ئەم باکئەپە بگەڕێندرێتەوە؟ زانیاری یاریزانەکان جێگای ئێستا دەگرنەوە.'
        : 'Restore JSON backup? Existing players, plans, and photos will be replaced.',
      tone: 'warning',
      confirmLabel: isKu ? 'گەڕاندنەوە' : 'Restore',
    });
    if (!ok) {
      if (restoreInputRef.current) restoreInputRef.current.value = '';
      return;
    }

    setRestoring(true);
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await api.post<{ importedPlayers: number }>('/api/settings/backup/import', {
        ...json,
        mode: 'replace',
      });
      await refreshAuth();
      notify(isKu ? `باکئەپ گەڕایەوە (${res.importedPlayers}).` : `Restored ${res.importedPlayers} player(s).`, 'success');
    } catch (err) {
      notify((err as Error).message || 'Invalid backup file.', 'error');
    } finally {
      setRestoring(false);
      if (restoreInputRef.current) restoreInputRef.current.value = '';
    }
  };

  const handleImportDb = async (file: File) => {
    const ok = await confirmAction({
      message: isKu
        ? 'ئەم فایلە .db جێگای داتابەیسی ئێستا بگرێتەوە؟'
        : 'Replace the active database with this .db snapshot?',
      tone: 'warning',
      confirmLabel: isKu ? 'گەڕاندنەوە' : 'Restore .db',
    });
    if (!ok) {
      if (restoreDbInputRef.current) restoreDbInputRef.current.value = '';
      return;
    }

    setRestoringDb(true);
    try {
      const form = new FormData();
      form.append('dbFile', file);
      const res = await api.post<{ totalPlayers: number }>('/api/settings/backup/import-db', form);
      await refreshAuth();
      notify(
        isKu ? `داتابەیس گەڕایەوە (${res.totalPlayers} یاریزان).` : `SQLite database restored (${res.totalPlayers} players).`,
        'success',
      );
    } catch (err) {
      notify((err as Error).message || 'Invalid SQLite .db file.', 'error');
    } finally {
      setRestoringDb(false);
      if (restoreDbInputRef.current) restoreDbInputRef.current.value = '';
    }
  };

  const handleDemoReset = async () => {
    const ok = await confirmAction({
      message: isKu ? 'داتای نموونە ڕیسێت بکرێتەوە؟' : 'Reset Demo data?',
      tone: 'warning',
      confirmLabel: isKu ? 'ڕیسێت' : 'Reset Demo',
    });
    if (!ok) return;
    setResettingDemo(true);
    try {
      await api.post('/api/settings/demo-reset');
      notify(isKu ? 'داتای نموونە ڕیسێت کرا.' : 'Demo data reset.', 'info');
      await refreshAuth();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setResettingDemo(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
          {t.settings.title}
        </h1>
        <p className="mt-0.5 text-sm text-[#6B7974] dark:text-[#8E9C97]">{t.settings.subtitle}</p>
      </div>

      {!isOwner && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-xs font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          {isKu ? 'تەنها خاوەن دەتوانێت ڕێکخستنەکان بگۆڕێت.' : 'Only the Gym Owner can modify settings.'}
        </div>
      )}

      {/* Clean 3-Tab Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('branding')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === 'branding' ? 'bg-teal-700 text-white dark:bg-teal-600' : 'btn-secondary !px-4 !py-2 !text-xs'
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          {t.settings.tabBranding}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('questions')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === 'questions' ? 'bg-teal-700 text-white dark:bg-teal-600' : 'btn-secondary !px-4 !py-2 !text-xs'
          }`}
        >
          <ClipboardList className="h-3.5 w-3.5" />
          {t.settings.tabQuestions}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('backup')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
            subTab === 'backup' ? 'bg-teal-700 text-white dark:bg-teal-600' : 'btn-secondary !px-4 !py-2 !text-xs'
          }`}
        >
          <Database className="h-3.5 w-3.5" />
          {t.settings.tabBackup}
        </button>
      </div>

      {subTab === 'branding' && (
        <form onSubmit={handleSaveBranding} className="calm-card p-6">
          <h2 className="mb-4 text-base font-bold text-[#17201D] dark:text-white">{t.settings.brandingTitle}</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.gymName}</label>
              <input type="text" disabled={!isOwner} value={gymName} onChange={(e) => setGymName(e.target.value)} className="calm-input font-bold disabled:opacity-60" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{t.auth.gymTagline}</label>
              <input type="text" disabled={!isOwner} value={gymTagline} onChange={(e) => setGymTagline(e.target.value)} className="calm-input disabled:opacity-60" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ئەکاونتی سۆشیال میدیا' : 'Social Handle'}</label>
              <input type="text" disabled={!isOwner} value={gymSocial} onChange={(e) => setGymSocial(e.target.value)} className="calm-input disabled:opacity-60" dir="ltr" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'تەلەفۆن' : 'Phone'}</label>
              <input type="text" disabled={!isOwner} value={gymPhone} onChange={(e) => setGymPhone(e.target.value)} className="calm-input disabled:opacity-60" dir="ltr" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ناونیشان' : 'Address'}</label>
              <input type="text" disabled={!isOwner} value={gymAddress} onChange={(e) => setGymAddress(e.target.value)} className="calm-input disabled:opacity-60" />
            </div>
          </div>

          {isOwner && (
            <div className="mt-5 flex justify-end">
              <button type="submit" disabled={savingBranding} className="btn-primary !px-5 !py-2 !text-xs">
                <Save className="h-3.5 w-3.5" />
                {savingBranding ? t.actions.saving : t.settings.saveBranding}
              </button>
            </div>
          )}
        </form>
      )}

      {subTab === 'questions' && (
        <div className="calm-card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#17201D] dark:text-white">{t.settings.questionsTitle}</h2>
              <p className="text-xs text-[#6B7974] dark:text-[#8E9C97]">{t.settings.questionsSubtitle}</p>
            </div>

            {isOwner && (
              <div className="flex items-center gap-2">
                <button type="button" onClick={handleResetQuestions} className="btn-secondary !px-3.5 !py-2 !text-xs">
                  <RotateCcw className="h-3.5 w-3.5" /> {t.settings.resetDefaults}
                </button>
                <button type="button" disabled={savingQs} onClick={handleSaveQuestions} className="btn-primary !px-4 !py-2 !text-xs">
                  <Save className="h-3.5 w-3.5" />
                  {savingQs ? t.actions.saving : t.settings.saveQuestions}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            {questions.map((q, idx) => (
              <div key={q.number} className="calm-surface grid grid-cols-1 gap-2 p-3 sm:grid-cols-12">
                <div className="flex items-center gap-2 sm:col-span-3">
                  <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-xs font-bold text-white">
                    {q.number}
                  </span>
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={q.category}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, category: e.target.value } : item)),
                      )
                    }
                    className="calm-input !py-1.5 !text-xs font-semibold disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={q.label}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                      )
                    }
                    className="calm-input !py-1.5 !text-xs font-bold disabled:opacity-60"
                  />
                </div>
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    disabled={!isOwner}
                    value={q.hint}
                    onChange={(e) =>
                      setQuestions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, hint: e.target.value } : item)),
                      )
                    }
                    placeholder={isKu ? 'ڕوونکردنەوە...' : 'Hint...'}
                    className="calm-input !py-1.5 !text-xs text-[#6B7974] disabled:opacity-60"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'backup' && (
        <div className="space-y-5">
          <div className="calm-card p-6">
            <h2 className="mb-1.5 text-base font-bold text-[#17201D] dark:text-white">{t.settings.storageTitle}</h2>
            <p className="text-xs text-[#6B7974] dark:text-[#8E9C97]">
              {t.settings.storageFolder}{' '}
              <code
                className="rounded-lg bg-[#EEF1EC] px-2.5 py-0.5 font-mono text-[11px] text-[#1C2522] dark:bg-white/10 dark:text-teal-300"
                dir="ltr"
              >
                {dataDir || './data'}
              </code>
            </p>
          </div>

          {isOwner && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="calm-card space-y-3 p-6">
                <div className="text-xs font-bold tracking-wider text-teal-700 uppercase dark:text-teal-400">
                  {isKu ? 'هەناردەکردنی باکئەپ' : 'Export Backups'}
                </div>
                <p className="text-xs leading-relaxed text-[#6B7974] dark:text-[#8FA099]">
                  {isKu
                    ? 'فایلی JSON هەموو داتا و وێنەکان لەخۆدەگرێت؛ فایلی .db تەنها داتابەیسی خاو دەگرێتەوە.'
                    : 'Portable .json bundles all records and photos; raw .db downloads a SQLite snapshot.'}
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <a href="/api/settings/backup/export" className="btn-primary !px-4 !py-2.5 !text-xs">
                    <Download className="h-4 w-4" />
                    {t.settings.exportJson}
                  </a>
                  <a href="/api/settings/backup/db" className="btn-secondary !px-4 !py-2.5 !text-xs">
                    <Download className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    {t.settings.exportDb}
                  </a>
                </div>
              </div>

              <div className="calm-card space-y-3 p-6">
                <div className="text-xs font-bold tracking-wider text-amber-700 uppercase dark:text-amber-400">
                  {isKu ? 'گەڕاندنەوەی داتا' : 'Restore Backup'}
                </div>
                <p className="text-xs leading-relaxed text-[#6B7974] dark:text-[#8FA099]">
                  {isKu
                    ? 'باکئەپی .json یان فایلی .db هەڵبژێرە بۆ گەڕاندنەوەی تەواو.'
                    : 'Upload a saved .json archive or a SQLite .db snapshot to restore immediately.'}
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <label className="btn-secondary cursor-pointer !px-4 !py-2.5 !text-xs">
                    <Upload className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    {restoring ? '...' : t.settings.restoreJson}
                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept=".json,application/json"
                      disabled={restoring}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportBackup(file);
                      }}
                      className="hidden"
                    />
                  </label>

                  <label className="btn-secondary cursor-pointer !px-4 !py-2.5 !text-xs">
                    <Database className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                    {restoringDb ? '...' : isKu ? 'گەڕاندنەوەی فایلی .db' : 'Restore .db File'}
                    <input
                      ref={restoreDbInputRef}
                      type="file"
                      accept=".db,.sqlite,.sqlite3"
                      disabled={restoringDb}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleImportDb(file);
                      }}
                      className="hidden"
                    />
                  </label>

                  {demoMode && (
                    <button
                      type="button"
                      disabled={resettingDemo}
                      onClick={handleDemoReset}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
                    >
                      <RefreshCw className="h-4 w-4" />
                      {resettingDemo ? '...' : t.settings.resetDemo}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
