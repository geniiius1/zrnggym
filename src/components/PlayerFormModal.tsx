import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AdminUser, PlayerSummary } from '../types';
import { uploadEntityAvatar } from '../utils/imageCompress';
import { AvatarPicker } from './AvatarPicker';
import { Modal } from './Modal';
import { PlayerAvatar } from './PlayerAvatar';

interface PlayerFormModalProps {
  open: boolean;
  onClose: () => void;
  player?: PlayerSummary | null;
  onSaved: (player: PlayerSummary) => void;
}

export const PlayerFormModal: React.FC<PlayerFormModalProps> = ({ open, onClose, player, onSaved }) => {
  const { admin, lang, t, notify } = useAuth();
  const [admins, setAdmins] = useState<AdminUser[]>(() => {
    const peek = api.getPeek<{ admins: AdminUser[] }>('/api/admins');
    return peek ? peek.admins.filter((a) => a.is_active === 1) : [];
  });
  const [saving, setSaving] = useState(false);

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

  useEffect(() => {
    if (!open) return;
    api
      .get<{ admins: AdminUser[] }>('/api/admins')
      .then((res) => setAdmins(res.admins.filter((a) => a.is_active === 1)))
      .catch(() => {});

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
    }
  }, [open, player, admin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      notify(lang === 'ku' ? 'ناوی تەواوی یاریزان پێویستە.' : 'Player full name is required.', 'error');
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

      notify(
        player
          ? lang === 'ku'
            ? 'پرۆفایلی یاریزان نوێکرایەوە.'
            : 'Player profile updated.'
          : lang === 'ku'
            ? 'یاریزانی نوێ تۆمارکرا!'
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

  const isKu = lang === 'ku';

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
          ? 'زانیاری یاریزان بنووسە کە لە واتسئەپ، ئینستاگرام یان تێلێگرامەوە نێردراوە.'
          : 'Enter customer information received from WhatsApp, Instagram, Telegram, or walk-in.'
      }
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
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
              name={fullName || player?.full_name || 'N'}
              avatarFilename={removeAvatar ? '' : player?.avatar_filename}
              previewUrl={previewUrl}
              size="lg"
            />
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
              {isKu ? 'ئەکاونت / ناوی بەکارهێنەر' : 'Social Handle / Username'}
            </label>
            <input
              type="text"
              value={socialHandle}
              onChange={(e) => setSocialHandle(e.target.value)}
              placeholder="@username"
              className="calm-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
          <div className="mb-3 text-xs font-bold tracking-wider text-[#6B7974] uppercase">
            {isKu ? 'پێوانەکانی لەش' : 'Body Metrics'}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <label className="mb-1 block text-xs font-medium">{isKu ? 'تەمەن' : 'Age'}</label>
              <input
                type="number"
                min="0"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="28"
                className="calm-input !px-2.5 !py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{isKu ? 'باڵا (سم)' : 'Height (cm)'}</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                placeholder="178"
                className="calm-input !px-2.5 !py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{isKu ? 'کێشی دەستپێک' : 'Start Wt (kg)'}</label>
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
                className="calm-input !px-2.5 !py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{isKu ? 'کێشی ئێستا' : 'Current Wt (kg)'}</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={currentWeightKg}
                onChange={(e) => setCurrentWeightKg(e.target.value)}
                placeholder="87.5"
                className="calm-input !px-2.5 !py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{isKu ? 'کێشی ئامانج' : 'Target Wt (kg)'}</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={targetWeightKg}
                onChange={(e) => setTargetWeightKg(e.target.value)}
                placeholder="80"
                className="calm-input !px-2.5 !py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">{isKu ? 'ڕێژەی چەوری %' : 'Body Fat %'}</label>
              <input
                type="number"
                min="0"
                step="0.1"
                value={bodyFatPct}
                onChange={(e) => setBodyFatPct(e.target.value)}
                placeholder="18"
                className="calm-input !px-2.5 !py-2"
              />
            </div>
          </div>
        </div>

        {/* Coaching Setup */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
              {isKu ? 'ڕاهێنەری بەرپرس' : 'Assigned Coach / Admin'}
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
            <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
              {isKu ? 'ڕێکەوتی تۆماربوون' : 'Joined Date'}
            </label>
            <input type="date" value={joinedAt} onChange={(e) => setJoinedAt(e.target.value)} className="calm-input" />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-rose-700 dark:text-rose-400">
            {isKu ? 'ئاگاداری پزیشکی / پێکان / حەساسیەت (ئارەزوومەندانە)' : 'Medical Alert / Injuries / Allergies Banner (Optional)'}
          </label>
          <input
            type="text"
            value={medicalAlert}
            onChange={(e) => setMedicalAlert(e.target.value)}
            placeholder={isKu ? 'بۆ نموونە: ئازاری ئەژنۆ یان حەساسیەتی شیر...' : 'e.g., Right knee injury, lactose intolerant...'}
            className="w-full rounded-xl border border-rose-200 bg-rose-50/50 px-3.5 py-2.5 text-sm focus:border-rose-400 focus:outline-none dark:border-rose-900/50 dark:bg-rose-950/20"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#47544F] dark:text-[#A7B5B0]">
            {isKu ? 'پوختەی گشتی ڕاهێنەر' : 'Coach Overview / Initial Summary Notes'}
          </label>
          <textarea
            rows={2}
            value={coachSummary}
            onChange={(e) => setCoachSummary(e.target.value)}
            placeholder={isKu ? 'پوختەیەک لەسەر یاریزان...' : 'Quick profile summary for coaches...'}
            className="calm-input"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#EAECE8] pt-4 dark:border-white/[0.07]">
          <button type="button" onClick={onClose} className="btn-secondary">
            {t.actions.cancel}
          </button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? t.actions.saving : player ? t.actions.save : t.actions.registerPlayer}
          </button>
        </div>
      </form>
    </Modal>
  );
};
