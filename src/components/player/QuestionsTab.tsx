import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ClipboardCopy, Flag, Save, Sparkles } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { PlayerAnswer } from '../../types';
import { formatQuestionsForSocialMedia } from '../../utils/format';

const SmartPasteModal = lazy(() =>
  import('../SmartPasteModal').then((m) => ({ default: m.SmartPasteModal })),
);

interface QuestionsTabProps {
  playerId: number;
  initialAnswers: PlayerAnswer[];
  onSaved: () => void;
}

export const QuestionsTab: React.FC<QuestionsTabProps> = ({ playerId, initialAnswers, onSaved }) => {
  const { gym, displayQuestions, lang, t, notify } = useAuth();
  const isKu = lang === 'ku';

  const [answers, setAnswers] = useState<PlayerAnswer[]>(initialAnswers);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusMode, setStatusMode] = useState<'all' | 'missing' | 'flagged'>('all');
  const [saving, setSaving] = useState(false);
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setAnswers(initialAnswers);
    setDirty(false);
    setCategoryFilter('All');
    setStatusMode('all');
  }, [initialAnswers]);

  const categories = ['All', ...Array.from(new Set(answers.map((a) => a.category)))];
  const answeredCount = answers.filter((a) => a.answer.trim().length > 0).length;
  const flaggedCount = answers.filter((a) => a.is_flagged === 1).length;
  const completionPct = Math.min(100, Math.round((answeredCount / 25) * 100));

  const updateAnswer = (qNum: number, text: string) => {
    setDirty(true);
    setAnswers((prev) => prev.map((a) => (a.question_number === qNum ? { ...a, answer: text } : a)));
  };

  const toggleFlag = (qNum: number) => {
    setDirty(true);
    setAnswers((prev) =>
      prev.map((a) => (a.question_number === qNum ? { ...a, is_flagged: a.is_flagged ? 0 : 1 } : a)),
    );
  };

  const handleSaveAll = useCallback(async () => {
    setSaving(true);
    try {
      await api.put(`/api/players/${playerId}/answers`, {
        answers: answers.map((a) => ({
          question_number: a.question_number,
          answer: a.answer,
          is_flagged: a.is_flagged,
        })),
      });
      setDirty(false);
      notify(isKu ? 'وەڵامەکان پاشەکەوتکران.' : 'Saved 25 answers.', 'success');
      onSaved();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }, [answers, isKu, notify, onSaved, playerId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && dirty && !saving) {
        e.preventDefault();
        void handleSaveAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dirty, handleSaveAll, saving]);

  const handleSmartPasteApply = (parsed: Record<number, string>) => {
    setDirty(true);
    setAnswers((prev) =>
      prev.map((a) => (parsed[a.question_number] ? { ...a, answer: parsed[a.question_number] } : a)),
    );
    notify(
      isKu
        ? `${Object.keys(parsed).length} وەڵام پڕکرانەوە.`
        : `Filled ${Object.keys(parsed).length} answers.`,
      'info',
    );
  };

  const handleCopyQuestions = async () => {
    try {
      await navigator.clipboard.writeText(formatQuestionsForSocialMedia(gym.gymName, displayQuestions, lang));
      notify(isKu ? '٢٥ پرسیار کۆپی کران.' : 'Copied 25 questions.', 'success');
    } catch {
      notify('Could not access clipboard.', 'error');
    }
  };

  const visibleAnswers = answers.filter((item) => {
    if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
    if (statusMode === 'missing' && item.answer.trim().length > 0) return false;
    if (statusMode === 'flagged' && item.is_flagged !== 1) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Compact Header with Progress */}
      <div className="calm-card p-5">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base font-bold text-[#17201D] dark:text-white">
              {isKu ? '٢٥ پرسیاری هەڵسەنگاندن' : '25 Intake Questions'}
            </h3>
            <span className="font-mono-num rounded-full bg-teal-50 px-3 py-0.5 text-xs font-bold text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
              {answeredCount} / 25
            </span>
            <div className="h-2 w-28 overflow-hidden rounded-full bg-[#E6EAE3] dark:bg-white/10">
              <div
                className="h-full rounded-full bg-teal-600 transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleCopyQuestions} className="btn-secondary !px-3.5 !py-2 !text-xs">
              <ClipboardCopy className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              {t.actions.copy25Short}
            </button>
            <button
              type="button"
              onClick={() => setSmartPasteOpen(true)}
              className="btn-secondary !border-sky-200 !bg-sky-50/70 !px-3.5 !py-2 !text-xs !text-sky-800 dark:!border-sky-800/60 dark:!bg-sky-950/40 dark:!text-sky-300"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {isKu ? 'هێنانی خێرا' : 'Smart Paste'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAll()}
              className="btn-primary !px-4 !py-2 !text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? t.actions.saving : dirty ? `${t.actions.save}*` : t.actions.save}
            </button>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EAECE8] pt-3 dark:border-white/[0.06]">
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`cursor-pointer rounded-xl px-3 py-1 text-xs font-semibold transition ${
                  categoryFilter === cat
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'bg-[#F3F5F2] text-[#55635E] hover:bg-[#E7EBE5] dark:bg-white/[0.06] dark:text-[#A3B1AC]'
                }`}
              >
                {cat === 'All' ? (isKu ? 'هەموو' : 'All') : cat}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl border border-[#DCE1DA] bg-[#F5F7F4] p-0.5 text-[11px] font-bold dark:border-white/10 dark:bg-[#141918]">
            {(
              [
                ['all', isKu ? 'هەموو' : 'All'],
                ['missing', `${isKu ? 'بەتاڵ' : 'Missing'} (${25 - answeredCount})`],
                ['flagged', `${isKu ? 'گرنگ' : 'Flagged'} (${flaggedCount})`],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setStatusMode(mode)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                  statusMode === mode
                    ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                    : 'text-[#6B7974] hover:text-[#17201D] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Clean Question List */}
      {visibleAnswers.length === 0 ? (
        <div className="calm-card border-dashed p-10 text-center text-xs text-[#7D8A85]">
          {isKu ? 'هیچ پرسیارێک لەم فلتەرەدا نییە.' : 'No questions match this filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleAnswers.map((item) => (
            <div
              key={item.question_number}
              className={`calm-card p-4 transition ${
                item.is_flagged ? 'border-rose-300 ring-1 ring-rose-200 dark:border-rose-800 dark:ring-rose-900/50' : ''
              }`}
            >
              <div className="mb-2 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="font-mono-num mt-0.5 inline-flex h-6 min-w-7 shrink-0 items-center justify-center rounded-lg bg-teal-700 px-1.5 text-xs font-bold text-white dark:bg-teal-600">
                    {item.question_number}
                  </span>
                  <div>
                    <label className="block text-sm font-bold text-[#17201D] dark:text-white">{item.label}</label>
                    <span className="text-[11px] text-[#7D8A85]">
                      {item.category}
                      {item.hint ? ` · ${item.hint}` : ''}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleFlag(item.question_number)}
                  title={isKu ? 'نیشانەکردن' : 'Flag'}
                  className={`cursor-pointer rounded-xl p-1.5 transition ${
                    item.is_flagged
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'text-[#8B9893] hover:bg-[#F3F5F2] dark:hover:bg-white/10'
                  }`}
                >
                  <Flag className="h-4 w-4" />
                </button>
              </div>

              <textarea
                rows={2}
                value={item.answer}
                onChange={(e) => updateAnswer(item.question_number, e.target.value)}
                placeholder={isKu ? 'وەڵام...' : 'Answer...'}
                className="calm-input !py-2"
              />
            </div>
          ))}
        </div>
      )}

      {dirty && (
        <div className="animate-panel-in sticky bottom-4 flex items-center justify-between rounded-2xl border border-teal-300 bg-teal-50/95 px-5 py-3 shadow-lg backdrop-blur dark:border-teal-800 dark:bg-teal-950/95">
          <span className="text-xs font-bold text-teal-900 dark:text-teal-200">
            {isKu ? 'گۆڕانکاری پاشەکەوتنەکراو هەیە (Ctrl+S).' : 'Unsaved changes (Ctrl+S).'}
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className="btn-primary !px-4 !py-1.5 !text-xs"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? t.actions.saving : t.actions.save}
          </button>
        </div>
      )}

      {smartPasteOpen && (
        <Suspense fallback={null}>
          <SmartPasteModal
            open={smartPasteOpen}
            onClose={() => setSmartPasteOpen(false)}
            questions={displayQuestions}
            onApply={handleSmartPasteApply}
          />
        </Suspense>
      )}
    </div>
  );
};
