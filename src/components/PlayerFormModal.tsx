import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, ClipboardList, Flag, ImagePlus, Sparkles, Trash2, User } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { translatePose } from '../i18n/translations';
import type { AdminUser, PlayerDetailResponse, PlayerSummary } from '../types';
import { formatQuestionsForSocialMedia } from '../utils/format';
import { compressImageFile, uploadEntityAvatar } from '../utils/imageCompress';
import { parseNumberedAnswers } from '../utils/smartParse';
import { AvatarPicker } from './AvatarPicker';
import { Modal } from './Modal';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerFormModalProps {
  open: boolean;
  onClose: () => void;
  player?: PlayerSummary | null;
  onSaved: (player: PlayerSummary) => void;
}

type ModalStep = 'profile' | 'questions' | 'photos';

interface DraftAnswer {
  question_number: number;
  answer: string;
  is_flagged: number;
}

export const PlayerFormModal: React.FC<PlayerFormModalProps> = ({ open, onClose, player, onSaved }) => {
  const { admin, gym, displayQuestions, lang, t, notify } = useAuth();
  const isKu = lang === 'ku';

  const [step, setStep] = useState<ModalStep>('profile');
  const [admins, setAdmins] = useState<AdminUser[]>(() => {
    const peek = api.getPeek<{ admins: AdminUser[] }>('/api/admins');
    return peek ? peek.admins.filter((a) => a.is_active === 1) : [];
  });
  const [saving, setSaving] = useState(false);

  // Step 1: Profile & Body Metrics
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'male' | 'female' | 'other'>('male');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [socialPlatform, setSocialPlatform] = useState('Instagram');
  const [socialHandle, setSocialHandle] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [startWeightKg, setStartWeightKg] = useState('');
  const [currentWeightKg, setCurrentWeightKg] = useState('');
  const [targetWeightKg, setTargetWeightKg] = useState('');
  const [bodyFatPct, setBodyFatPct] = useState('');
  const [goal, setGoal] = useState('Fat Loss');
  const [activityLevel, setActivityLevel] = useState('Moderate');
  const [trainingLocation, setTrainingLocation] = useState('Commercial Gym');
  const [status, setStatus] = useState('Intake Pending');
  const [medicalAlert, setMedicalAlert] = useState('');
  const [coachSummary, setCoachSummary] = useState('');
  const [assignedAdminId, setAssignedAdminId] = useState<string>('');
  const [joinedAt, setJoinedAt] = useState(new Date().toISOString().slice(0, 10));
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  // Step 2: 25 Intake Question Answers
  const [draftAnswers, setDraftAnswers] = useState<DraftAnswer[]>([]);
  const [answersTouched, setAnswersTouched] = useState(false);
  const [qCatFilter, setQCatFilter] = useState('All');
  const [smartPasteOpen, setSmartPasteOpen] = useState(false);
  const [smartRaw, setSmartRaw] = useState('');

  // Step 3: Initial Body Photos (when creating)
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [bodyPhotoFiles, setBodyPhotoFiles] = useState<File[]>([]);
  const [bodyPhotoPose, setBodyPhotoPose] = useState('Front');
  const [bodyPhotoNote, setBodyPhotoNote] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep('profile');
    setQCatFilter('All');
    setSmartPasteOpen(false);
    setSmartRaw('');
    setBodyPhotoFiles([]);
    setBodyPhotoPose('Front');
    setBodyPhotoNote('');

    api
      .get<{ admins: AdminUser[] }>('/api/admins')
      .then((res) => setAdmins(res.admins.filter((a) => a.is_active === 1)))
      .catch(() => {});

    const blankAnswers: DraftAnswer[] = Array.from({ length: 25 }, (_, idx) => ({
      question_number: idx + 1,
      answer: '',
      is_flagged: 0,
    }));

    if (player) {
      setAvatarFile(null);
      setRemoveAvatar(false);
      setFullName(player.full_name || '');
      setGender(player.gender || 'male');
      setAge(player.age ? String(player.age) : '');
      setPhone(player.phone || '');
      setSocialPlatform(player.social_platform || 'Instagram');
      setSocialHandle(player.social_handle || '');
      setHeightCm(player.height_cm ? String(player.height_cm) : '');
      setStartWeightKg(player.start_weight_kg ? String(player.start_weight_kg) : '');
      setCurrentWeightKg(player.current_weight_kg ? String(player.current_weight_kg) : '');
      setTargetWeightKg(player.target_weight_kg ? String(player.target_weight_kg) : '');
      setBodyFatPct(player.body_fat_pct ? String(player.body_fat_pct) : '');
      setGoal(player.goal || 'Fat Loss');
      setActivityLevel(player.activity_level || 'Moderate');
      setTrainingLocation(player.training_location || 'Commercial Gym');
      setStatus(player.status || 'Active');
      setMedicalAlert(player.medical_alert || '');
      setCoachSummary(player.coach_summary || '');
      setAssignedAdminId(player.assigned_admin_id ? String(player.assigned_admin_id) : '');
      setJoinedAt(player.joined_at || new Date().toISOString().slice(0, 10));
      setAnswersTouched(false);
      setDraftAnswers(blankAnswers);

      api
        .get<PlayerDetailResponse>(`/api/players/${player.id}`)
        .then((res) => {
          setDraftAnswers(
            Array.from({ length: 25 }, (_, i) => {
              const found = res.answers.find((a) => a.question_number === i + 1);
              return {
                question_number: i + 1,
                answer: found?.answer || '',
                is_flagged: found?.is_flagged ? 1 : 0,
              };
            }),
          );
        })
        .catch(() => {});
    } else {
      setAvatarFile(null);
      setRemoveAvatar(false);
      setFullName('');
      setGender('male');
      setAge('');
      setPhone('');
      setSocialPlatform('Instagram');
      setSocialHandle('');
      setHeightCm('');
      setStartWeightKg('');
      setCurrentWeightKg('');
      setTargetWeightKg('');
      setBodyFatPct('');
      setGoal('Fat Loss');
      setActivityLevel('Moderate');
      setTrainingLocation('Commercial Gym');
      setStatus('Intake Pending');
      setMedicalAlert('');
      setCoachSummary('');
      setAssignedAdminId(admin?.id ? String(admin.id) : '');
      setJoinedAt(new Date().toISOString().slice(0, 10));
      setDraftAnswers(blankAnswers);
      setAnswersTouched(false);
    }
  }, [open, player, admin]);

  const photoPreviews = useMemo(
    () => bodyPhotoFiles.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })),
    [bodyPhotoFiles],
  );

  useEffect(() => {
    return () => {
      photoPreviews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [photoPreviews]);

  const answeredCount = draftAnswers.filter((a) => a.answer.trim().length > 0).length;
  const parsedSmart = useMemo(() => parseNumberedAnswers(smartRaw), [smartRaw]);
  const parsedSmartCount = Object.keys(parsedSmart).length;

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(displayQuestions.map((q) => q.category)))],
    [displayQuestions],
  );

  const visibleQuestions = useMemo(
    () => (qCatFilter === 'All' ? displayQuestions : displayQuestions.filter((q) => q.category === qCatFilter)),
    [displayQuestions, qCatFilter],
  );

  const handleApplySmartPaste = () => {
    if (parsedSmartCount === 0) return;
    setAnswersTouched(true);
    setDraftAnswers((prev) =>
      prev.map((item) => (parsedSmart[item.question_number] ? { ...item, answer: parsedSmart[item.question_number] } : item)),
    );
    setSmartRaw('');
    setSmartPasteOpen(false);
    notify(
      isKu ? `${parsedSmartCount} وەڵام پڕکرانەوە.` : `Filled ${parsedSmartCount} answers.`,
      'info',
    );
  };

  const handleCopy25Questions = async () => {
    try {
      await navigator.clipboard.writeText(formatQuestionsForSocialMedia(gym.gymName, displayQuestions, lang));
      notify(isKu ? 'هەموو ٢٥ پرسیارەکە کۆپی کران.' : 'Copied 25 questions.', 'success');
    } catch {
      notify('Could not access clipboard.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setStep('profile');
      notify(isKu ? 'تکایە ناوی تەواوی یاریزان بنووسە.' : 'Player full name is required.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        fullName,
        gender,
        age: age ? Number(age) : null,
        phone,
        socialPlatform,
        socialHandle,
        heightCm: heightCm ? Number(heightCm) : null,
        startWeightKg: startWeightKg ? Number(startWeightKg) : null,
        currentWeightKg: currentWeightKg ? Number(currentWeightKg) : startWeightKg ? Number(startWeightKg) : null,
        targetWeightKg: targetWeightKg ? Number(targetWeightKg) : null,
        bodyFatPct: bodyFatPct ? Number(bodyFatPct) : null,
        goal,
        activityLevel,
        trainingLocation,
        status,
        medicalAlert,
        coachSummary,
        assignedAdminId: assignedAdminId ? Number(assignedAdminId) : null,
        joinedAt,
      };

      const res = player
        ? await api.put<{ player: PlayerSummary }>(`/api/players/${player.id}`, payload)
        : await api.post<{ player: PlayerSummary }>('/api/players', payload);

      let finalPlayer = res.player;

      if (avatarFile) {
        const avRes = await uploadEntityAvatar(`/api/players/${finalPlayer.id}/avatar`, avatarFile);
        finalPlayer = { ...finalPlayer, avatar_filename: avRes.avatar_filename || '' };
      } else if (player && removeAvatar && player.avatar_filename) {
        await api.delete(`/api/players/${player.id}/avatar`);
        finalPlayer = { ...finalPlayer, avatar_filename: '' };
      }

      if (answersTouched || draftAnswers.some((a) => a.answer.trim().length > 0 || a.is_flagged === 1)) {
        await api.put(`/api/players/${finalPlayer.id}/answers`, { answers: draftAnswers });
      }

      if (bodyPhotoFiles.length > 0) {
        const processed = await Promise.all(bodyPhotoFiles.map((f) => compressImageFile(f)));
        const fd = new FormData();
        for (const f of processed) fd.append('photos', f);
        fd.append('pose', bodyPhotoPose);
        fd.append('takenDate', joinedAt);
        if (currentWeightKg || startWeightKg) fd.append('weightKg', currentWeightKg || startWeightKg);
        if (bodyPhotoNote) fd.append('notes', bodyPhotoNote);
        await api.post(`/api/players/${finalPlayer.id}/photos`, fd);
      }

      notify(
        player
          ? isKu
            ? 'پرۆفایلی یاریزان نوێکرایەوە.'
            : 'Player profile updated.'
          : isKu
            ? 'یاریزانی نوێ بە تەواوی تۆمارکرا!'
            : 'New player registered!',
        'success',
      );
      onSaved(finalPlayer);
      onClose();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        player
          ? `${isKu ? 'دەستکاری یاریزان' : 'Edit Player'} · ${player.full_name}`
          : isKu
            ? 'تۆمارکردنی یاریزانی نوێ'
            : 'Register New Player'
      }
      subtitle={
        isKu
          ? 'زانیاری، وەڵامی ٢٥ پرسیار و وێنەکانی لەش تۆمار بکە.'
          : 'Enter athlete profile, 25 intake answers, and body photos in one place.'
      }
      maxWidthClass="max-w-4xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Step Tabs Switcher */}
        <div className="calm-surface grid grid-cols-3 gap-1.5 p-1.5">
          <button
            type="button"
            onClick={() => setStep('profile')}
            className={`flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg text-xs font-bold transition ${
              step === 'profile'
                ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                : 'text-[#55635E] hover:text-[#17201D] dark:text-[#9AA8A3] dark:hover:text-white'
            }`}
          >
            <User className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isKu ? '١. زانیاری و پێوانە' : '1. Profile & Metrics'}</span>
          </button>

          <button
            type="button"
            onClick={() => setStep('questions')}
            className={`flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg text-xs font-bold transition ${
              step === 'questions'
                ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                : 'text-[#55635E] hover:text-[#17201D] dark:text-[#9AA8A3] dark:hover:text-white'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isKu ? '٢. ٢٥ پرسیار' : '2. 25 Questions'}</span>
            <span className="font-mono-num rounded-full bg-teal-100/80 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-black/25 dark:text-teal-200">
              {answeredCount}/25
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStep('photos')}
            className={`flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg text-xs font-bold transition ${
              step === 'photos'
                ? 'bg-white text-teal-800 shadow-2xs dark:bg-teal-600 dark:text-white'
                : 'text-[#55635E] hover:text-[#17201D] dark:text-[#9AA8A3] dark:hover:text-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{isKu ? '٣. وێنەکانی لەش' : '3. Body Photos'}</span>
            {bodyPhotoFiles.length > 0 && (
              <span className="font-mono-num rounded-full bg-teal-100/80 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-black/25 dark:text-teal-200">
                {bodyPhotoFiles.length}
              </span>
            )}
          </button>
        </div>

        {/* STEP 1: PROFILE & METRICS */}
        {step === 'profile' && (
          <div className="animate-panel-in space-y-5">
            <AvatarPicker
              selectedFile={avatarFile}
              markedRemoved={removeAvatar}
              hasExistingAvatar={Boolean(player?.avatar_filename)}
              onSelectFile={(f) => {
                setAvatarFile(f);
                setRemoveAvatar(false);
              }}
              onClearOrRemove={() => {
                setAvatarFile(null);
                if (player?.avatar_filename) setRemoveAvatar(true);
              }}
              renderPreview={(previewUrl) => (
                <PlayerAvatar
                  playerId={player?.id ?? 0}
                  name={fullName || player?.full_name || ''}
                  avatarFilename={removeAvatar ? '' : player?.avatar_filename}
                  previewUrl={previewUrl}
                  size="lg"
                />
              )}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'ناوی تەواو *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={isKu ? 'هێمن هەورامی' : 'Hemin Hawrami'}
                  className="calm-input"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'ڕەگەز' : 'Gender'}
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'male' | 'female' | 'other')}
                  className="calm-input"
                >
                  <option value="male">{isKu ? 'نێر' : 'Male'}</option>
                  <option value="female">{isKu ? 'مێ' : 'Female'}</option>
                  <option value="other">{isKu ? 'هیتر' : 'Other'}</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'سەرچاوەی سۆشیال میدیا' : 'Social Media Source'}
                </label>
                <select value={socialPlatform} onChange={(e) => setSocialPlatform(e.target.value)} className="calm-input">
                  <option value="Instagram">Instagram</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Telegram">Telegram</option>
                  <option value="TikTok">TikTok</option>
                  <option value="Facebook">Facebook</option>
                  <option value="Walk-in">{isKu ? 'سەردانی ڕاستەوخۆ' : 'In-Person / Walk-in'}</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'ئەکاونت / ناوی بەکارهێنەر' : 'Social Handle / Username'}
                </label>
                <input
                  type="text"
                  value={socialHandle}
                  onChange={(e) => setSocialHandle(e.target.value)}
                  placeholder="@username"
                  dir="ltr"
                  className="calm-input"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'مۆبایل / واتسئەپ' : 'Phone / WhatsApp Number'}
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+964 750 ..."
                  className="calm-input"
                  dir="ltr"
                />
              </div>
            </div>

            {/* Body Metrics */}
            <div className="calm-surface p-4">
              <div className="mb-3 text-xs font-bold tracking-wider text-[#6B7974] uppercase dark:text-[#8FA099]">
                {isKu ? 'پێوانەکانی لەش' : 'Body Metrics'}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div>
                  <label className="mb-1 block truncate text-[11px] font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {isKu ? 'تەمەن' : 'Age'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="28"
                    dir="ltr"
                    className="calm-input calm-input-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="mb-1 block truncate text-[11px] font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {isKu ? 'باڵا (سم)' : 'Height (cm)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="178"
                    dir="ltr"
                    className="calm-input calm-input-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="mb-1 block truncate text-[11px] font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {isKu ? 'کێشی دەستپێک' : 'Start Wt (kg)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={startWeightKg}
                    onChange={(e) => {
                      setStartWeightKg(e.target.value);
                      if (!player && !currentWeightKg) setCurrentWeightKg(e.target.value);
                    }}
                    placeholder="90"
                    dir="ltr"
                    className="calm-input calm-input-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="mb-1 block truncate text-[11px] font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {isKu ? 'کێشی ئێستا' : 'Current Wt (kg)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={currentWeightKg}
                    onChange={(e) => setCurrentWeightKg(e.target.value)}
                    placeholder="87.5"
                    dir="ltr"
                    className="calm-input calm-input-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="mb-1 block truncate text-[11px] font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {isKu ? 'کێشی ئامانج' : 'Target Wt (kg)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(e.target.value)}
                    placeholder="80"
                    dir="ltr"
                    className="calm-input calm-input-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="mb-1 block truncate text-[11px] font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                    {isKu ? 'چەوری %' : 'Body Fat %'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={bodyFatPct}
                    onChange={(e) => setBodyFatPct(e.target.value)}
                    placeholder="18"
                    dir="ltr"
                    className="calm-input calm-input-sm font-mono-num"
                  />
                </div>
              </div>
            </div>

            {/* Coaching Setup */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'ئامانجی سەرەکی' : 'Primary Goal'}
                </label>
                <select value={goal} onChange={(e) => setGoal(e.target.value)} className="calm-input">
                  <option value="Fat Loss">{t.goalMap['Fat Loss']}</option>
                  <option value="Muscle Gain">{t.goalMap['Muscle Gain']}</option>
                  <option value="Body Recomp">{t.goalMap['Body Recomp']}</option>
                  <option value="Strength">{t.goalMap['Strength']}</option>
                  <option value="Athletic">{t.goalMap['Athletic']}</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'ئاستی جوڵە' : 'Activity Level'}
                </label>
                <select value={activityLevel} onChange={(e) => setActivityLevel(e.target.value)} className="calm-input">
                  <option value="Sedentary">{isKu ? 'کەم جوڵە (دانیشتن)' : 'Sedentary'}</option>
                  <option value="Light">{isKu ? 'سووک' : 'Light'}</option>
                  <option value="Moderate">{isKu ? 'مامناوەند' : 'Moderate'}</option>
                  <option value="Very Active">{isKu ? 'زۆر چالاک' : 'Very Active'}</option>
                  <option value="Athlete">{isKu ? 'وەرزشوانی پێشکەوتوو' : 'Athlete'}</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'شوێنی ڕاهێنان' : 'Training Location'}
                </label>
                <select
                  value={trainingLocation}
                  onChange={(e) => setTrainingLocation(e.target.value)}
                  className="calm-input"
                >
                  <option value="Commercial Gym">{isKu ? 'هۆڵی جیم' : 'Commercial Gym'}</option>
                  <option value="Home Gym">{isKu ? 'ماڵەوە بە ئامێر' : 'Home Gym'}</option>
                  <option value="No Equipment">{isKu ? 'بێ ئامێر / کێشی لەش' : 'Bodyweight / No Equipment'}</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'دۆخ' : 'Status'}
                </label>
                <select value={status} onChange={(e) => setStatus(e.target.value)} className="calm-input">
                  <option value="Intake Pending">{t.statusMap['Intake Pending']}</option>
                  <option value="Active">{t.statusMap['Active']}</option>
                  <option value="Needs Update">{t.statusMap['Needs Update']}</option>
                  <option value="Paused">{t.statusMap['Paused']}</option>
                  <option value="Completed">{t.statusMap['Completed']}</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'ڕاهێنەری بەرپرس' : 'Assigned Coach'}
                </label>
                <select value={assignedAdminId} onChange={(e) => setAssignedAdminId(e.target.value)} className="calm-input">
                  <option value="">{isKu ? 'دیاری نەکراوە' : 'Unassigned'}</option>
                  {admins.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.full_name} ({a.role === 'owner' ? t.roles.owner : t.roles.admin})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                  {isKu ? 'ڕێکەوتی تۆماربوون' : 'Joined Date'}
                </label>
                <input type="date" value={joinedAt} onChange={(e) => setJoinedAt(e.target.value)} className="calm-input" />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-rose-700 dark:text-rose-400">
                {isKu
                  ? 'ئاگاداری پزیشکی / پێکان / حەساسیەت (ئارەزوومەندانە)'
                  : 'Medical Alert / Injuries / Allergies (Optional)'}
              </label>
              <input
                type="text"
                value={medicalAlert}
                onChange={(e) => setMedicalAlert(e.target.value)}
                placeholder={isKu ? 'بۆ نموونە: ئازاری ئەژنۆ یان حەساسیەتی شیر...' : 'e.g., Right knee injury, lactose intolerant...'}
                className="calm-input !border-rose-200 !bg-rose-50/60 focus:!border-rose-400 dark:!border-rose-900/50 dark:!bg-rose-950/20"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
                {isKu ? 'پوختەی گشتی ڕاهێنەر' : 'Coach Summary Notes'}
              </label>
              <textarea
                rows={2}
                value={coachSummary}
                onChange={(e) => setCoachSummary(e.target.value)}
                placeholder={isKu ? 'پوختەیەک لەسەر یاریزان...' : 'Quick profile summary for coaches...'}
                className="calm-input"
              />
            </div>
          </div>
        )}

        {/* STEP 2: 25 INTAKE QUESTIONS & SMART PASTE */}
        {step === 'questions' && (
          <div className="animate-panel-in space-y-4">
            <div className="calm-surface flex flex-wrap items-center justify-between gap-2.5 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={qCatFilter}
                  onChange={(e) => setQCatFilter(e.target.value)}
                  className="calm-input calm-input-sm !w-auto font-semibold"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'All' ? (isKu ? 'هەموو ٢٥ پرسیارەکان' : 'All 25 Questions') : cat}
                    </option>
                  ))}
                </select>
                <span className="font-mono-num text-xs font-bold text-teal-700 dark:text-teal-400">
                  {answeredCount} / 25
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => void handleCopy25Questions()} className="btn-secondary btn-sm">
                  {t.actions.copy25Short}
                </button>
                <button
                  type="button"
                  onClick={() => setSmartPasteOpen((prev) => !prev)}
                  className="btn-secondary btn-sm !border-sky-200 !bg-sky-50/80 !text-sky-800 dark:!border-sky-800/60 dark:!bg-sky-950/40 dark:!text-sky-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isKu ? 'هێنانی خێرای وەڵامەکان' : 'Smart Paste DM'}
                </button>
              </div>
            </div>

            {smartPasteOpen && (
              <div className="calm-surface space-y-3 border-sky-200/80 p-4 dark:border-sky-800/50">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#17201D] dark:text-white">
                    {isKu ? 'نامەی وەڵامە ژمارەکراوەکان (1. ... 25.) لێرە دابنێ' : 'Paste numbered answers (1. ... 25.) from DM'}
                  </span>
                  <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400">
                    {parsedSmartCount} / 25
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={smartRaw}
                  onChange={(e) => setSmartRaw(e.target.value)}
                  placeholder={isKu ? '1. دابەزاندنی چەوری\n2. کاری نووسینگە...' : '1. Lose 8kg\n2. Desk job...'}
                  className="calm-input !text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setSmartPasteOpen(false)} className="btn-secondary btn-sm">
                    {t.actions.cancel}
                  </button>
                  <button
                    type="button"
                    disabled={parsedSmartCount === 0}
                    onClick={handleApplySmartPaste}
                    className="btn-primary btn-sm"
                  >
                    {isKu ? `پڕکردنەوەی ${parsedSmartCount} وەڵام` : `Fill ${parsedSmartCount} Answers`}
                  </button>
                </div>
              </div>
            )}

            <div className="max-h-[46vh] space-y-2.5 overflow-y-auto pe-1">
              {visibleQuestions.map((q) => {
                const draft = draftAnswers.find((d) => d.question_number === q.number) || {
                  question_number: q.number,
                  answer: '',
                  is_flagged: 0,
                };
                return (
                  <div
                    key={q.number}
                    className={`calm-surface p-3.5 transition ${
                      draft.is_flagged ? 'border-rose-300 ring-1 ring-rose-200 dark:border-rose-800 dark:ring-rose-900/40' : ''
                    }`}
                  >
                    <div className="mb-2 flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="font-mono-num mt-0.5 inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-lg bg-[#0F6D66] px-1.5 text-[11px] font-bold text-white dark:bg-teal-600">
                          {q.number}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-[#17201D] dark:text-white">{q.label}</div>
                          {q.hint && <div className="text-[11px] text-[#7D8A85]">{q.hint}</div>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAnswersTouched(true);
                          setDraftAnswers((prev) =>
                            prev.map((a) =>
                              a.question_number === q.number ? { ...a, is_flagged: a.is_flagged ? 0 : 1 } : a,
                            ),
                          );
                        }}
                        title={isKu ? 'نیشانەکردنی گرنگ' : 'Flag answer'}
                        className={`cursor-pointer rounded-lg p-1.5 transition ${
                          draft.is_flagged
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'text-[#8B9893] hover:bg-white dark:hover:bg-white/10'
                        }`}
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={draft.answer}
                      onChange={(e) => {
                        setAnswersTouched(true);
                        const val = e.target.value;
                        setDraftAnswers((prev) =>
                          prev.map((a) => (a.question_number === q.number ? { ...a, answer: val } : a)),
                        );
                      }}
                      placeholder={isKu ? 'وەڵامی پرسیار لێرە بنووسە...' : 'Write answer here...'}
                      className="calm-input !min-h-[60px] !py-2 !text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 3: BODY PHOTOS */}
        {step === 'photos' && (
          <div className="animate-panel-in space-y-4">
            <div className="calm-surface space-y-3 p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <label className="flex h-[42px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#C7D2C5] bg-white/70 px-3 text-xs font-semibold text-[#283430] transition hover:border-teal-600 dark:border-white/15 dark:bg-white/[0.03] dark:text-white sm:col-span-5">
                  <ImagePlus className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                  <span className="truncate">
                    {bodyPhotoFiles.length > 0
                      ? `${bodyPhotoFiles.length} ${isKu ? 'وێنە هەڵبژێردرا' : 'photo(s) ready'}`
                      : isKu
                        ? 'هەڵبژاردنی وێنەی لەش'
                        : 'Select Body Photos'}
                  </span>
                  <input
                    ref={photoInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length > 0) setBodyPhotoFiles((prev) => [...prev, ...files]);
                    }}
                    className="hidden"
                  />
                </label>

                <select
                  value={bodyPhotoPose}
                  onChange={(e) => setBodyPhotoPose(e.target.value)}
                  className="calm-input sm:col-span-3"
                >
                  <option value="Front">{translatePose('Front', lang)}</option>
                  <option value="Back">{translatePose('Back', lang)}</option>
                  <option value="Left Side">{translatePose('Left Side', lang)}</option>
                  <option value="Right Side">{translatePose('Right Side', lang)}</option>
                  <option value="Check-in">{translatePose('Check-in', lang)}</option>
                </select>

                <input
                  type="text"
                  value={bodyPhotoNote}
                  onChange={(e) => setBodyPhotoNote(e.target.value)}
                  placeholder={isKu ? 'تێبینی وێنە...' : 'Photo note...'}
                  className="calm-input sm:col-span-4"
                />
              </div>

              {photoPreviews.length > 0 ? (
                <div className="flex flex-wrap gap-3 pt-2">
                  {photoPreviews.map((pv, idx) => (
                    <div
                      key={`${pv.name}-${idx}`}
                      className="group relative h-24 w-20 overflow-hidden rounded-xl border border-[#DCE1DA] bg-[#141918] dark:border-white/10"
                    >
                      <img src={pv.url} alt={pv.name} className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setBodyPhotoFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute end-1 top-1 cursor-pointer rounded-full bg-rose-600 p-1 text-white shadow"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-[#7D8A85]">
                  {player
                    ? isKu
                      ? 'دەتوانیت وێنەی نوێ زیاد بکەیت یان وێنە کۆنەکان لە پەڕەی یاریزان ببینیت.'
                      : 'Add new body photos here or view existing gallery in the player profile.'
                    : isKu
                      ? 'وێنەکانی لەش کە لە واتسئەپ یان ئینستاگرامەوە نێردراون لێرە هەڵبژێرە.'
                      : 'Attach starting body check-in photos sent from Instagram or WhatsApp.'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAECE8] pt-4 dark:border-white/[0.07]">
          <div className="flex items-center gap-2">
            {step !== 'profile' && (
              <button
                type="button"
                onClick={() => setStep(step === 'photos' ? 'questions' : 'profile')}
                className="btn-secondary"
              >
                <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                {isKu ? 'گەڕانەوە' : 'Back'}
              </button>
            )}
            {step !== 'photos' && (
              <button
                type="button"
                onClick={() => setStep(step === 'profile' ? 'questions' : 'photos')}
                className="btn-secondary"
              >
                <span>
                  {step === 'profile'
                    ? isKu
                      ? 'دواتر: ٢٥ پرسیار'
                      : 'Next: 25 Questions'
                    : isKu
                      ? 'دواتر: وێنەکان'
                      : 'Next: Body Photos'}
                </span>
                <ChevronRight className="h-4 w-4 rtl:rotate-180" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button type="button" onClick={onClose} className="btn-secondary">
              {t.actions.cancel}
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? t.actions.saving : player ? t.actions.save : t.actions.registerPlayer}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
