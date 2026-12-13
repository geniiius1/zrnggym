import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Edit3, KeyRound, Trash2, UserPlus } from 'lucide-react';
import { api } from '../api/client';
import { AvatarPicker } from '../components/AvatarPicker';
import { Modal } from '../components/Modal';
import { StaffAvatar } from '../components/PlayerAvatar';
import { useAuth } from '../context/AuthContext';
import type { AdminUser } from '../types';
import { formatDateShort } from '../utils/format';
import { uploadEntityAvatar } from '../utils/imageCompress';

export const AdminsPage: React.FC = () => {
  const { admin: currentAdmin, lang, t, refreshAuth, notify, confirmAction } = useAuth();
  const isKu = lang === 'ku';

  const [admins, setAdmins] = useState<AdminUser[]>(() => {
    const peek = api.getPeek<{ admins: AdminUser[] }>('/api/admins');
    return peek?.admins || [];
  });
  const [loading, setLoading] = useState<boolean>(() => !api.getPeek('/api/admins'));

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [role, setRole] = useState<'owner' | 'admin'>('admin');
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const quickAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const [quickTargetAdminId, setQuickTargetAdminId] = useState<number | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newOwnPassword, setNewOwnPassword] = useState('');
  const [changingOwnPw, setChangingOwnPw] = useState(false);

  const isOwner = currentAdmin?.role === 'owner';

  const loadAdmins = useCallback(async () => {
    if (!api.getPeek('/api/admins')) setLoading(true);
    try {
      const res = await api.get<{ admins: AdminUser[] }>('/api/admins');
      setAdmins(res.admins);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  const openCreateModal = () => {
    setEditing(null);
    setAvatarFile(null);
    setRemoveAvatar(false);
    setFullName('');
    setUsername('');
    setEmail('');
    setSpecialty('');
    setRole('admin');
    setIsActive(true);
    setPassword('');
    setModalOpen(true);
  };

  const openEditModal = (a: AdminUser) => {
    setEditing(a);
    setAvatarFile(null);
    setRemoveAvatar(false);
    setFullName(a.full_name);
    setUsername(a.username);
    setEmail(a.email || '');
    setSpecialty(a.specialty || '');
    setRole(a.role);
    setIsActive(a.is_active === 1);
    setPassword('');
    setModalOpen(true);
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let targetId: number;
      if (editing) {
        const res = await api.put<{ admin: AdminUser }>(`/api/admins/${editing.id}`, {
          fullName,
          email,
          specialty,
          role,
          isActive,
          newPassword: password || undefined,
        });
        targetId = res.admin.id;
        notify(isKu ? `زانیاری ئەدمین ${fullName} نوێکرایەوە.` : `Updated admin ${fullName}.`, 'success');
      } else {
        const res = await api.post<{ admin: AdminUser }>('/api/admins', {
          fullName,
          username,
          email,
          specialty,
          role,
          password,
        });
        targetId = res.admin.id;
        notify(isKu ? `ئەدمینی نوێ "${username}" دروستکرا!` : `New admin "${username}" created!`, 'success');
      }

      if (avatarFile) {
        await uploadEntityAvatar(`/api/admins/${targetId}/avatar`, avatarFile);
      } else if (editing && removeAvatar && editing.avatar_filename) {
        await api.delete(`/api/admins/${targetId}/avatar`);
      }

      setModalOpen(false);
      void loadAdmins();
      if (targetId === currentAdmin?.id) {
        void refreshAuth();
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickRowAvatar = async (file: File) => {
    const targetId = quickTargetAdminId;
    if (!targetId) return;
    try {
      await uploadEntityAvatar(`/api/admins/${targetId}/avatar`, file);
      notify(isKu ? 'وێنەی پرۆفایل نوێکرایەوە.' : 'Profile picture updated.', 'success');
      void loadAdmins();
      if (targetId === currentAdmin?.id) {
        void refreshAuth();
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setQuickTargetAdminId(null);
      if (quickAvatarInputRef.current) quickAvatarInputRef.current.value = '';
    }
  };

  const handleDeleteAdmin = async (target: AdminUser) => {
    const ok = await confirmAction({
      message: isKu
        ? `ئەدمین "${target.full_name}" (@${target.username}) بە هەمیشەیی بسڕدرێتەوە؟`
        : `Remove admin "${target.full_name}" (@${target.username}) permanently?`,
      confirmLabel: t.actions.delete,
    });
    if (!ok) return;
    try {
      await api.delete(`/api/admins/${target.id}`);
      notify(isKu ? 'ئەدمین لابرا.' : 'Admin account removed.', 'info');
      void loadAdmins();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newOwnPassword.length < 6) {
      notify(isKu ? 'وشەی نهێنی نوێ لانیکەم ٦ پیت بێت.' : 'New password must be at least 6 characters.', 'error');
      return;
    }
    setChangingOwnPw(true);
    try {
      await api.post('/api/auth/change-password', {
        currentPassword,
        newPassword: newOwnPassword,
      });
      setCurrentPassword('');
      setNewOwnPassword('');
      notify(isKu ? 'وشەی نهێنی نوێکرایەوە.' : 'Your password has been updated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setChangingOwnPw(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#17201D] dark:text-white">
            {t.admins.title}
          </h1>
          <p className="mt-1 text-sm text-[#6B7974] dark:text-[#8E9C97]">{t.admins.subtitle}</p>
        </div>

        {isOwner && (
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <UserPlus className="h-4 w-4" />
            {t.admins.addAdmin}
          </button>
        )}
      </div>

      {!isOwner && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-xs font-semibold text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          {t.admins.coachNotice}
        </div>
      )}

      <div className="calm-card overflow-hidden">
        {loading ? (
          <div className="h-48 animate-pulse bg-[#E5E8E2] dark:bg-white/10" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-[#EAECE8] bg-[#F8FAF7] text-xs text-[#6B7974] uppercase dark:border-white/[0.06] dark:bg-white/[0.02]">
                <tr>
                  <th className="px-6 py-4 font-semibold">{isKu ? 'ئەدمین / ڕاهێنەر' : 'Admin / Coach'}</th>
                  <th className="px-4 py-4 font-semibold">{isKu ? 'ناوی بەکارهێنەر' : 'Username & Email'}</th>
                  <th className="px-4 py-4 font-semibold">{isKu ? 'ڕۆڵ' : 'Role'}</th>
                  <th className="px-4 py-4 font-semibold">{isKu ? 'یاریزانان' : 'Assigned Players'}</th>
                  <th className="px-4 py-4 font-semibold">{isKu ? 'دوایین چوونەژوورەوە' : 'Last Login'}</th>
                  <th className="px-4 py-4 font-semibold">{isKu ? 'دۆخ' : 'Status'}</th>
                  {isOwner && <th className="px-4 py-4 text-end font-semibold">{isKu ? 'کردار' : 'Actions'}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF1EC] dark:divide-white/[0.05]">
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          <StaffAvatar
                            adminId={a.id}
                            name={a.full_name}
                            avatarFilename={a.avatar_filename}
                            size="md"
                          />
                          {(isOwner || a.id === currentAdmin?.id) && (
                            <button
                              type="button"
                              onClick={() => {
                                setQuickTargetAdminId(a.id);
                                quickAvatarInputRef.current?.click();
                              }}
                              title={isKu ? 'گۆڕینی وێنەی پرۆفایل' : 'Change profile picture'}
                              className="absolute -end-1 -bottom-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-white bg-teal-700 text-white shadow-xs transition hover:bg-teal-600 dark:border-[#191F1D] dark:bg-teal-600"
                            >
                              <Camera className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-[#17201D] dark:text-white">
                            {a.full_name}
                            {a.id === currentAdmin?.id && (
                              <span className="ms-2 rounded-md bg-[#F0F3EE] px-1.5 py-0.5 text-[10px] font-bold text-[#5C6964] dark:bg-white/10">
                                {isKu ? 'تۆ' : 'YOU'}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#6B7974]">{a.specialty || (isKu ? 'ڕاهێنەر' : 'Coach')}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-xs">
                      <div className="font-mono-num font-semibold text-[#2A3531] dark:text-[#E2E8E5]">
                        <span dir="ltr">@{a.username}</span>
                      </div>
                      <div className="text-[#7D8A85]">
                        <span dir="ltr">{a.email || '-'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          a.role === 'owner'
                            ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                            : 'bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        }`}
                      >
                        {a.role === 'owner' ? t.roles.owner : t.roles.admin}
                      </span>
                    </td>
                    <td className="font-mono-num px-4 py-4 text-xs font-bold">{a.assigned_players_count || 0}</td>
                    <td className="px-4 py-4 text-xs text-[#6B7974]">
                      {a.last_login_at ? formatDateShort(a.last_login_at, lang) : isKu ? 'هەرگیز' : 'Never'}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          a.is_active === 1
                            ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        }`}
                      >
                        {a.is_active === 1 ? (isKu ? 'چالاک' : 'Active') : isKu ? 'ناچالاک' : 'Disabled'}
                      </span>
                    </td>
                    {isOwner && (
                      <td className="px-4 py-4 text-end">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(a)}
                            className="rounded-xl p-1.5 text-[#6B7974] hover:bg-[#F3F5F2] hover:text-[#17201D] dark:hover:bg-white/10"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {a.id !== currentAdmin?.id && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteAdmin(a)}
                              className="rounded-xl p-1.5 text-[#8B9893] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <form onSubmit={handleChangeOwnPassword} className="calm-card p-6">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-teal-700 dark:text-teal-400" />
          <h2 className="text-base font-bold text-[#17201D] dark:text-white">{t.admins.changeOwnPassword}</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder={isKu ? 'وشەی نهێنی ئێستا' : 'Current password'}
            className="calm-input"
          />
          <input
            type="password"
            required
            minLength={6}
            value={newOwnPassword}
            onChange={(e) => setNewOwnPassword(e.target.value)}
            placeholder={isKu ? 'وشەی نهێنی نوێ (لانیکەم ٦ پیت)' : 'New password (min 6 chars)'}
            className="calm-input"
          />
          <button type="submit" disabled={changingOwnPw} className="btn-primary">
            {changingOwnPw ? t.actions.saving : t.admins.updatePasswordBtn}
          </button>
        </div>
      </form>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editing
            ? `${isKu ? 'دەستکاری ئەدمین' : 'Edit Admin'} · ${editing.full_name}`
            : isKu
              ? 'دروستکردنی هەژماری ئەدمینی نوێ'
              : 'Create New Admin Account'
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveAdmin} className="space-y-4">
          <AvatarPicker
            selectedFile={avatarFile}
            markedRemoved={removeAvatar}
            hasExistingAvatar={Boolean(editing?.avatar_filename)}
            onSelectFile={(f) => {
              setAvatarFile(f);
              setRemoveAvatar(false);
            }}
            onClearOrRemove={() => {
              setAvatarFile(null);
              if (editing?.avatar_filename) setRemoveAvatar(true);
            }}
            renderPreview={(previewUrl) => (
              <StaffAvatar
                adminId={editing?.id ?? 0}
                name={fullName || editing?.full_name || 'A'}
                avatarFilename={removeAvatar ? '' : editing?.avatar_filename}
                previewUrl={previewUrl}
                size="lg"
              />
            )}
          />

          <div>
            <label className="mb-1 block text-xs font-semibold">{isKu ? 'ناوی تەواو *' : 'Full Name *'}</label>
            <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="calm-input" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ناوی بەکارهێنەر *' : 'Username *'}</label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="calm-input disabled:opacity-60"
                dir="ltr"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ئیمەیڵ' : 'Email (Optional)'}</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="calm-input" dir="ltr" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'پسپۆڕی' : 'Specialty / Title'}</label>
              <input type="text" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className="calm-input" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">{isKu ? 'ڕۆڵ' : 'Role'}</label>
              <select value={role} onChange={(e) => setRole(e.target.value as 'owner' | 'admin')} className="calm-input">
                <option value="admin">{t.roles.admin}</option>
                <option value="owner">{t.roles.owner}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              {editing
                ? isKu
                  ? 'وشەی نهێنی نوێ (بە بەتاڵی جێی بهێڵە ئەگەر نایگۆڕیت)'
                  : 'Reset Password (leave blank to keep current)'
                : isKu
                  ? 'وشەی نهێنی * (لانیکەم ٦ پیت)'
                  : 'Password * (min 6 characters)'}
            </label>
            <input
              type="password"
              dir="ltr"
              required={!editing}
              minLength={editing && !password ? undefined : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="calm-input"
            />
          </div>

          {editing && (
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded accent-teal-700" />
              {isKu ? 'هەژمار چالاکە (دەتوانێت بچێتە ژوورەوە)' : 'Account Active (can log in)'}
            </label>
          )}

          <div className="flex justify-end gap-3 border-t border-[#EAECE8] pt-4 dark:border-white/[0.06]">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              {t.actions.cancel}
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? t.actions.saving : t.actions.save}
            </button>
          </div>
        </form>
      </Modal>

      <input
        ref={quickAvatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleQuickRowAvatar(f);
        }}
        className="hidden"
      />
    </div>
  );
};
