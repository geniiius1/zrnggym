import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { IntakeQuestionDef } from '../types';
import { parseNumberedAnswers } from '../utils/smartParse';
import { Modal } from './Modal';

interface SmartPasteModalProps {
  open: boolean;
  onClose: () => void;
  questions: IntakeQuestionDef[];
  onApply: (parsed: Record<number, string>) => void;
}

export const SmartPasteModal: React.FC<SmartPasteModalProps> = ({ open, onClose, questions, onApply }) => {
  const { lang, t } = useAuth();
  const [rawText, setRawText] = useState('');
  const isKu = lang === 'ku';

  const parsed = useMemo(() => parseNumberedAnswers(rawText), [rawText]);
  const matchedNumbers = useMemo(
    () =>
      Object.keys(parsed)
        .map(Number)
        .sort((a, b) => a - b),
    [parsed],
  );

  const handleApply = () => {
    if (matchedNumbers.length === 0) return;
    onApply(parsed);
    setRawText('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isKu ? 'هێنانی خێرای وەڵامەکان (١–٢٥)' : 'Smart Paste Customer Answers (1–25)'}
      subtitle={
        isKu
          ? 'نامەی ژمارەکراوی کڕیار لە واتسئەپ، ئینستاگرام یان تێلێگرام لێرە دابنێ بۆ پڕکردنەوەی خۆکار.'
          : 'Paste the numbered reply sent by the customer on WhatsApp, Instagram, or Telegram to auto-fill the 25 questions.'
      }
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
            {isKu ? 'دەقی وەڵامی کڕیار لێرە دابنێ' : 'Paste Customer Chat Message'}
          </label>
          <textarea
            rows={8}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              isKu
                ? `نموونە:\n1. دابەزاندنی ١٠ کیلۆ\n2. کاری نووسینگە ٨ کاتژمێر\n...\n25. 9/10 پابەندم`
                : `Example:\n1. Lose 10kg in 4 months\n2. Desk job 8 hours daily\n...\n25. 9/10 committed`
            }
            className="calm-input font-mono text-xs"
          />
        </div>

        <div className="calm-surface p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#1C2522] dark:text-white">
              <Sparkles className="h-4 w-4 text-teal-600" />
              {isKu ? `وەڵامە دۆزراوەکان: ${matchedNumbers.length} / ٢٥` : `Detected Answers: ${matchedNumbers.length} / 25`}
            </span>
            <span className="text-[11px] text-[#6B7974]">1. / 1) / Q1:</span>
          </div>

          {matchedNumbers.length === 0 ? (
            <p className="text-xs text-[#6B7974]">
              {isKu
                ? 'وەڵامەکان بە ژمارە دەستپێبکە وەک 1. یان ١. بۆ پێشاندانی ڕاستەوخۆ لێرە.'
                : 'Paste numbered answers starting with 1., 2., etc. to preview matches here.'}
            </p>
          ) : (
            <div className="max-h-52 space-y-2 overflow-y-auto pe-1">
              {matchedNumbers.map((num) => {
                const q = questions.find((item) => item.number === num);
                return (
                  <div
                    key={num}
                    className="rounded-xl border border-[#E4E8E2] bg-white p-3 text-xs dark:border-white/10 dark:bg-[#191F1D]"
                  >
                    <div className="font-semibold text-teal-700 dark:text-teal-400">
                      {isKu ? `${num}.` : `Q${num}.`} {q?.label || (isKu ? `پرسیاری ${num}` : `Question ${num}`)}
                    </div>
                    <div className="mt-1 whitespace-pre-wrap text-[#2A3531] dark:text-[#E2E8E5]">{parsed[num]}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#EAECE8] pt-4 dark:border-white/[0.07]">
          <button type="button" onClick={onClose} className="btn-secondary">
            {t.actions.cancel}
          </button>
          <button
            type="button"
            disabled={matchedNumbers.length === 0}
            onClick={handleApply}
            className="btn-primary"
          >
            {isKu ? `پڕکردنەوەی ${matchedNumbers.length} وەڵام` : `Fill ${matchedNumbers.length} Matched Answers`}
          </button>
        </div>
      </div>
    </Modal>
  );
};
