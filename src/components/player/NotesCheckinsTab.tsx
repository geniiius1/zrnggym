import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Pin, Plus, Scale, StickyNote, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { translateNoteCategory } from '../../i18n/translations';
import type { PlayerCheckin, PlayerNote } from '../../types';
import { formatDateShort } from '../../utils/format';
import { WeightChart } from '../WeightChart';

interface NotesCheckinsTabProps {
  playerId: number;
  targetWeight?: number | null;
  checkins: PlayerCheckin[];
  notes: PlayerNote[];
  onUpdated: () => void;
}

export const NotesCheckinsTab: React.FC<NotesCheckinsTabProps> = ({
  playerId,
  targetWeight,
  checkins,
  notes,
  onUpdated,
}) => {
  const { lang, notify, confirmAction } = useAuth();
  const isKu = lang === 'ku';

  const [noteCategory, setNoteCategory] = useState('General');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  const [checkinFormOpen, setCheckinFormOpen] = useState(false);
  const [checkinDate, setCheckinDate] = useState(new Date().toISOString().slice(0, 10));
  const [weightKg, setWeightKg] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [armsCm, setArmsCm] = useState('');
  const [adherenceScore, setAdherenceScore] = useState('9');
  const [checkinNotes, setCheckinNotes] = useState('');
  const [savingCheckin, setSavingCheckin] = useState(false);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    setSavingNote(true);
    try {
      await api.post(`/api/players/${playerId}/notes`, {
        category: noteCategory,
        title: noteTitle,
        content: noteContent,
        isPinned: notePinned,
      });
      setNoteTitle('');
      setNoteContent('');
      setNotePinned(false);
      notify(isKu ? 'تێبینی پاشەکەوتکرا.' : 'Note saved.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleTogglePin = async (note: PlayerNote) => {
    try {
      await api.put(`/api/players/${playerId}/notes/${note.id}`, {
        isPinned: note.is_pinned ? 0 : 1,
      });
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم تێبینییە بسڕدرێتەوە؟' : 'Delete this note?',
      confirmLabel: isKu ? 'سڕینەوە' : 'Delete',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/players/${playerId}/notes/${noteId}`);
      notify(isKu ? 'تێبینی سڕایەوە.' : 'Note deleted.', 'info');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleAddCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weightKg && !waistCm && !checkinNotes.trim()) {
      notify(isKu ? 'کێش، کەمەر یان تێبینی بنووسە.' : 'Enter weight, waist, or note.', 'error');
      return;
    }
    setSavingCheckin(true);
    try {
      await api.post(`/api/players/${playerId}/checkins`, {
        checkinDate,
        weightKg: weightKg ? Number(weightKg) : null,
        bodyFatPct: bodyFatPct ? Number(bodyFatPct) : null,
        waistCm: waistCm ? Number(waistCm) : null,
        chestCm: chestCm ? Number(chestCm) : null,
        armsCm: armsCm ? Number(armsCm) : null,
        adherenceScore: adherenceScore ? Number(adherenceScore) : null,
        notes: checkinNotes,
      });
      setWeightKg('');
      setBodyFatPct('');
      setWaistCm('');
      setChestCm('');
      setArmsCm('');
      setCheckinNotes('');
      setCheckinFormOpen(false);
      notify(isKu ? 'پێوانەی نوێ تۆمارکرا.' : 'Check-in recorded.', 'success');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingCheckin(false);
    }
  };

  const handleDeleteCheckin = async (id: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم پێوانەیە بسڕدرێتەوە؟' : 'Remove this check-in?',
      confirmLabel: isKu ? 'سڕینەوە' : 'Remove',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/players/${playerId}/checkins/${id}`);
      notify(isKu ? 'پێوانە لابرا.' : 'Check-in removed.', 'info');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      {/* Coaching Notes */}
      <div className="space-y-4">
        <form onSubmit={handleAddNote} className="calm-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <StickyNote className="h-4 w-4 text-teal-700 dark:text-teal-400" />
            <h3 className="text-base font-bold text-[#17201D] dark:text-white">
              {isKu ? 'تێبینی ڕاهێنەر' : 'Coach Notes'}
            </h3>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <select value={noteCategory} onChange={(e) => setNoteCategory(e.target.value)} className="calm-input calm-input-sm">
                <option value="General">{isKu ? 'گشتی' : 'General'}</option>
                <option value="Check-in">{isKu ? 'پشکنین' : 'Check-in'}</option>
                <option value="Injury / Health">{isKu ? 'پێکان / تەندروستی' : 'Injury / Health'}</option>
                <option value="Training">{isKu ? 'ڕاهێنان' : 'Training'}</option>
                <option value="Nutrition">{isKu ? 'خۆراک' : 'Nutrition'}</option>
                <option value="Payment / Plan">{isKu ? 'ئابوونە / پرۆگرام' : 'Payment / Plan'}</option>
                <option value="Private">{isKu ? 'تێبینی تایبەت' : 'Private Note'}</option>
              </select>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder={isKu ? 'سەردێڕ (ئارەزوومەندانە)' : 'Title (optional)'}
                className="calm-input calm-input-sm"
              />
            </div>

            <textarea
              rows={3}
              required
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder={isKu ? 'تێبینییەکەت لێرە بنووسە...' : 'Write coach note...'}
              className="calm-input"
            />

            <div className="flex items-center justify-between">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                <input
                  type="checkbox"
                  checked={notePinned}
                  onChange={(e) => setNotePinned(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-600"
                />
                {isKu ? 'جێگیرکردن لە سەرەوە' : 'Pin to top'}
              </label>

              <button type="submit" disabled={savingNote} className="btn-primary btn-sm">
                <Plus className="h-3.5 w-3.5" />
                {savingNote ? '...' : isKu ? 'زیادکردن' : 'Add Note'}
              </button>
            </div>
          </div>
        </form>

        <div className="space-y-3">
          {notes.length === 0 ? (
            <div className="calm-card border-dashed p-8 text-center text-sm text-[#6B7974]">
              {isKu ? 'هیچ تێبینییەک نەنووسراوە.' : 'No notes yet.'}
            </div>
          ) : (
            notes.map((n) => (
              <div
                key={n.id}
                className={`calm-card p-4 ${
                  n.is_pinned ? 'border-amber-300 ring-1 ring-amber-200 dark:border-amber-800 dark:ring-amber-900/40' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-[#394540] dark:bg-white/10 dark:text-[#D9E2DF]">
                        {translateNoteCategory(n.category, lang)}
                      </span>
                      {n.is_pinned ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <Pin className="h-3 w-3" /> {isKu ? 'جێگیرکراو' : 'Pinned'}
                        </span>
                      ) : null}
                    </div>
                    {n.title && <h4 className="mt-1.5 text-sm font-bold text-[#17201D] dark:text-white">{n.title}</h4>}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(n)}
                      className={`rounded-xl p-1.5 transition ${
                        n.is_pinned ? 'text-amber-600' : 'text-[#8B9893] hover:bg-[#F3F5F2] dark:hover:bg-white/10'
                      }`}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNote(n.id)}
                      className="rounded-xl p-1.5 text-[#8B9893] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#2A3531] dark:text-[#D9E2DF]">
                  {n.content}
                </p>
                <div className="mt-2.5 text-[11px] text-[#7D8A85]">
                  {n.author_name || (isKu ? 'ڕاهێنەر' : 'Coach')} · {formatDateShort(n.created_at, lang)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Measurements & Check-Ins */}
      <div className="space-y-4">
        <div className="calm-card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-base font-bold text-[#17201D] dark:text-white">
                {isKu ? 'کێش و پێوانەکان' : 'Weight & Measurements'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setCheckinFormOpen((prev) => !prev)}
              className="btn-primary btn-sm"
            >
              {checkinFormOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {isKu ? 'تۆمارکردنی پێوانە' : 'Log Check-In'}
            </button>
          </div>

          {checkinFormOpen && (
            <form onSubmit={handleAddCheckin} className="calm-surface mb-4 space-y-3 p-4">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <input type="date" value={checkinDate} onChange={(e) => setCheckinDate(e.target.value)} className="calm-input calm-input-sm" />
                <input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} placeholder={isKu ? 'کێش (kg)' : 'Weight (kg)'} className="calm-input calm-input-sm" />
                <input type="number" step="0.1" value={bodyFatPct} onChange={(e) => setBodyFatPct(e.target.value)} placeholder={isKu ? 'چەوری %' : 'BF%'} className="calm-input calm-input-sm" />
                <input type="number" step="0.5" value={waistCm} onChange={(e) => setWaistCm(e.target.value)} placeholder={isKu ? 'کەمەر (cm)' : 'Waist (cm)'} className="calm-input calm-input-sm" />
                <input type="number" step="0.5" value={chestCm} onChange={(e) => setChestCm(e.target.value)} placeholder={isKu ? 'سنگ (cm)' : 'Chest (cm)'} className="calm-input calm-input-sm" />
                <input type="number" step="0.5" value={armsCm} onChange={(e) => setArmsCm(e.target.value)} placeholder={isKu ? 'باسک (cm)' : 'Arms (cm)'} className="calm-input calm-input-sm" />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input type="number" min={1} max={10} value={adherenceScore} onChange={(e) => setAdherenceScore(e.target.value)} className="calm-input calm-input-sm w-20 font-mono-num" title="1-10" />
                <input type="text" value={checkinNotes} onChange={(e) => setCheckinNotes(e.target.value)} placeholder={isKu ? 'تێبینی...' : 'Check-in note...'} className="calm-input calm-input-sm flex-1" />
                <button type="submit" disabled={savingCheckin} className="btn-primary btn-sm">
                  {savingCheckin ? '...' : isKu ? 'پاشەکەوت' : 'Save'}
                </button>
              </div>
            </form>
          )}

          <WeightChart checkins={checkins} targetWeight={targetWeight} />
        </div>

        <div className="calm-card overflow-hidden">
          <div className="border-b border-[#EAECE8] px-5 py-3 text-xs font-bold text-[#6B7974] uppercase dark:border-white/[0.06]">
            {isKu ? `مێژوو (${checkins.length})` : `History (${checkins.length})`}
          </div>
          {checkins.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#7D8A85]">
              {isKu ? 'هیچ پێوانەیەک تۆمار نەکراوە.' : 'No measurements yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="bg-[#F8FAF7] text-[11px] text-[#6B7974] uppercase dark:bg-white/[0.02]">
                  <tr>
                    <th className="px-4 py-2.5">{isKu ? 'ڕێکەوت' : 'Date'}</th>
                    <th className="px-3 py-2.5">{isKu ? 'کێش' : 'Weight'}</th>
                    <th className="px-3 py-2.5">{isKu ? 'کەمەر' : 'Waist'}</th>
                    <th className="px-3 py-2.5">{isKu ? 'چەوری %' : 'BF%'}</th>
                    <th className="px-3 py-2.5">{isKu ? 'تێبینی' : 'Note'}</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EC] dark:divide-white/[0.05]">
                  {[...checkins].reverse().map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-2.5 font-semibold">{formatDateShort(c.checkin_date, lang)}</td>
                      <td className="font-mono-num px-3 py-2.5 font-bold text-teal-700 dark:text-teal-400">
                        <span dir="ltr" className="inline-block">
                          {c.weight_kg ? `${c.weight_kg} kg` : '-'}
                        </span>
                      </td>
                      <td className="font-mono-num px-3 py-2.5">
                        <span dir="ltr" className="inline-block">
                          {c.waist_cm ? `${c.waist_cm} cm` : '-'}
                        </span>
                      </td>
                      <td className="font-mono-num px-3 py-2.5">
                        <span dir="ltr" className="inline-block">
                          {c.body_fat_pct ? `${c.body_fat_pct}%` : '-'}
                        </span>
                      </td>
                      <td className="max-w-[160px] truncate px-3 py-2.5 text-[#6B7974]">{c.notes || '-'}</td>
                      <td className="px-3 py-2.5 text-end">
                        <button type="button" onClick={() => void handleDeleteCheckin(c.id)} className="text-[#8B9893] hover:text-rose-600">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
