import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, LogOut, Trash2, X } from 'lucide-react';
import { Emoji } from '../../components/Emoji';
import { getDeviceTimezone } from '../../lib/date';
import { detectImageSignature } from '../../lib/fileSecurity';
import { validatePasswordPolicy } from '../../lib/passwordPolicy';
import { navigate } from '../../lib/router';
import {
  SUPPORT_OPTIONS,
  WELLBEING_DISCLAIMER,
  type AccessibilitySettings,
  type ProfileDetailsInput,
  type WellbeingPreferences,
  type WellbeingSupportKey,
  type WellbeingSupportProfile,
} from '../../types';
import { getLevelProgress, getLevelVisual } from '../rewards/levelSystem';
import { useAuth } from '../auth/AuthContext';
import { AccessibilitySettingsPanel } from '../wellbeing/AccessibilitySettingsPanel';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional extra section (e.g. notification settings) rendered inside the modal */
  extraSection?: React.ReactNode;
  supportProfile?: WellbeingSupportProfile;
  wellbeingPreferences?: WellbeingPreferences;
  accessibilitySettings?: AccessibilitySettings;
  onToggleSupport?: (key: WellbeingSupportKey) => Promise<void>;
  onSaveCampusCounselling?: (input: { name: string; contact: string; hours: string }) => Promise<void>;
  onSaveAccessibility?: (
    partial: Partial<Omit<AccessibilitySettings, 'updatedAt'>>
  ) => Promise<void>;
}

const PREVIEW_SIZE = 220;
const OUTPUT_SIZE = 512;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function friendlyError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return 'That password doesn’t match. Try again.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Confirmation was cancelled.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For safety, please sign out and sign in again, then retry.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts — wait a minute and try again.';
  }
  if (code === 'storage/unauthorized') {
    return 'Photo upload is blocked by your Firebase Storage rules (see the setup note).';
  }
  if (err instanceof Error && err.message && !err.message.startsWith('{')) {
    return err.message;
  }
  return fallback;
}

function listTimezones(current: string): string[] {
  let zones: string[] = [];
  try {
    const intl = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
    zones = intl.supportedValuesOf ? intl.supportedValuesOf('timeZone') : [];
  } catch {
    zones = [];
  }
  if (!zones.length) zones = ['Asia/Kolkata', 'UTC', 'Europe/London', 'America/New_York'];
  if (current && !zones.includes(current)) zones = [current, ...zones];
  return zones;
}

function formatMemberSince(ts: { toDate: () => Date } | null | undefined): string {
  if (!ts) return 'just now';
  return ts
    .toDate()
    .toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    .toLowerCase();
}

/* ---------------- Circle crop editor ---------------- */

interface CropEditorProps {
  file: File;
  busy: boolean;
  onCancel: () => void;
  onSave: (blob: Blob) => void;
}

const CropEditor: React.FC<CropEditorProps> = ({ file, busy, onCancel, onSave }) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);
  const objectUrl = useMemo(() => URL.createObjectURL(file), [file]);

  useEffect(() => {
    const image = new Image();
    image.onload = () => setImg(image);
    image.src = objectUrl;
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  const baseScale = img ? Math.max(PREVIEW_SIZE / img.naturalWidth, PREVIEW_SIZE / img.naturalHeight) : 1;
  const scale = baseScale * zoom;
  const drawW = img ? img.naturalWidth * scale : PREVIEW_SIZE;
  const drawH = img ? img.naturalHeight * scale : PREVIEW_SIZE;

  // Keep the image covering the circle
  const clamp = (x: number, y: number) => {
    const maxX = Math.max(0, (drawW - PREVIEW_SIZE) / 2);
    const maxY = Math.max(0, (drawH - PREVIEW_SIZE) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) };
  };

  useEffect(() => {
    setOffset((o) => clamp(o.x, o.y));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, img]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    setOffset(clamp(d.ox + (e.clientX - d.startX), d.oy + (e.clientY - d.startY)));
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  const exportCrop = () => {
    if (!img) return;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const k = OUTPUT_SIZE / PREVIEW_SIZE;
    const x = (PREVIEW_SIZE - drawW) / 2 + offset.x;
    const y = (PREVIEW_SIZE - drawH) / 2 + offset.y;
    ctx.fillStyle = '#FFFDD0';
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(img, x * k, y * k, drawW * k, drawH * k);
    canvas.toBlob((blob) => blob && onSave(blob), 'image/jpeg', 0.9);
  };

  return (
    <div className="neo-card-sm bg-white p-5 space-y-4">
      <p className="font-bold text-[1rem] text-[#3F292B] inline-flex items-center gap-2">
        <Emoji name="camera" size={20} />
        <span>drag to position, slide to zoom</span>
      </p>
      <div className="flex justify-center">
        <div
          className="relative rounded-full border-2 border-[#3F292B] shadow-[4px_4px_0_#3F292B] overflow-hidden bg-[#FFFDD0] touch-none cursor-grab active:cursor-grabbing select-none"
          style={{ width: PREVIEW_SIZE, height: PREVIEW_SIZE }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {img ? (
            <img
              src={objectUrl}
              alt="crop preview"
              loading="lazy"
              draggable={false}
              className="absolute max-w-none pointer-events-none"
              style={{
                width: drawW,
                height: drawH,
                left: (PREVIEW_SIZE - drawW) / 2 + offset.x,
                top: (PREVIEW_SIZE - drawH) / 2 + offset.y,
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center font-mono-label text-[0.875rem]">
              loading…
            </div>
          )}
        </div>
      </div>
      <label className="block">
        <span className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">zoom</span>
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full accent-[#670626]"
        />
      </label>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="neo-btn flex-1 bg-white text-[#3F292B] font-bold cursor-pointer disabled:opacity-60"
        >
          cancel
        </button>
        <button
          type="button"
          onClick={exportCrop}
          disabled={busy || !img}
          className="neo-btn flex-1 bg-[#670626] text-[#FFFDD0] font-bold cursor-pointer disabled:opacity-60"
        >
          {busy ? 'saving…' : 'save photo'}
        </button>
      </div>
    </div>
  );
};

/* ---------------- Profile modal ---------------- */

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  extraSection,
  supportProfile,
  wellbeingPreferences,
  accessibilitySettings,
  onToggleSupport,
  onSaveCampusCounselling,
  onSaveAccessibility,
}) => {
  const {
    user,
    profile,
    signOutUser,
    updateProfileDetails,
    uploadAvatar,
    removeAvatar,
    changePassword,
    sendVerificationEmail,
    deleteWellbeingData,
    deleteAccount,
  } = useAuth();

  const emptyForm: ProfileDetailsInput = {
    name: '',
    username: '',
    college: '',
    branch: '',
    year: '',
    bio: '',
    goals: '',
    timezone: getDeviceTimezone(),
  };
  const [form, setForm] = useState<ProfileDetailsInput>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);

  const [campusName, setCampusName] = useState('');
  const [campusContact, setCampusContact] = useState('');
  const [campusHours, setCampusHours] = useState('');
  const [campusBusy, setCampusBusy] = useState(false);
  const [confirmWellbeingDelete, setConfirmWellbeingDelete] = useState(false);
  const [wellbeingBusy, setWellbeingBusy] = useState(false);
  const [wellbeingMessage, setWellbeingMessage] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletePw, setDeletePw] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Load real profile values whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;
    setForm({
      name: profile?.name || user?.displayName || '',
      username: profile?.username || '',
      college: profile?.college || '',
      branch: profile?.branch || '',
      year: profile?.year || '',
      bio: profile?.bio || '',
      goals: profile?.goals || '',
      timezone: profile?.timezone || getDeviceTimezone(),
    });
    setFormError(null);
    setToast(null);
    setPendingFile(null);
    setPhotoError(null);
    setPwMessage(null);
    setCampusName(wellbeingPreferences?.campusCounsellingName || '');
    setCampusContact(wellbeingPreferences?.campusCounsellingContact || '');
    setCampusHours(wellbeingPreferences?.campusCounsellingHours || '');
    setConfirmWellbeingDelete(false);
    setWellbeingMessage(null);
    setDeleteOpen(false);
    setDeleteConfirm('');
    setDeletePw('');
    setDeleteError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const timezones = useMemo(() => listTimezones(form.timezone), [form.timezone]);

  if (!isOpen || !user) return null;

  const usesPassword = user.providerData.some((p) => p.providerId === 'password');
  const usesGoogle = user.providerData.some((p) => p.providerId === 'google.com');
  const photo = profile?.photoURL || user.photoURL || null;
  const initial = (form.name || user.email || 'U').trim().charAt(0).toUpperCase();
  const xp = profile?.xp ?? 0;
  const levelProgress = getLevelProgress(xp, profile?.level ?? 0);
  const level = levelProgress.level;
  const levelVisual = getLevelVisual(level);

  const setField = (key: keyof ProfileDetailsInput) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.name.trim()) {
      setFormError('Your name cannot be empty.');
      return;
    }
    if (form.username.trim() && form.username.trim().length < 3) {
      setFormError('Username must be at least 3 characters (or leave it empty).');
      return;
    }
    setSaving(true);
    try {
      await updateProfileDetails(form);
      setToast('profile saved ✨');
    } catch (err) {
      setFormError(friendlyError(err, 'Couldn’t save your profile. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setPhotoError(null);
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setPhotoError('Use a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setPhotoError('That photo is over 5 MB — pick a smaller one.');
      return;
    }
    try {
      const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (!detectImageSignature(head)) {
        setPhotoError('That file does not match a valid JPG, PNG, or WebP image.');
        return;
      }
      setPendingFile(file);
    } catch {
      setPhotoError('Could not read the selected photo.');
    }
  };

  const handleSavePhoto = async (blob: Blob) => {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await uploadAvatar(blob);
      setPendingFile(null);
      setToast('new photo saved 📸');
    } catch (err) {
      setPhotoError(friendlyError(err, 'Photo upload failed. Try again.'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await removeAvatar();
      setToast('photo removed');
    } catch (err) {
      setPhotoError(friendlyError(err, 'Couldn’t remove the photo. Try again.'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    if (!currentPw) {
      setPwMessage('Enter your current password first.');
      return;
    }
    const pwErr = validatePasswordPolicy(newPw);
    if (pwErr) {
      setPwMessage(pwErr);
      return;
    }
    setPwBusy(true);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setPwMessage('password updated 🔒');
    } catch (err) {
      setPwMessage(friendlyError(err, 'Couldn’t change the password.'));
    } finally {
      setPwBusy(false);
    }
  };

  const handleVerify = async () => {
    setPwMessage(null);
    try {
      await sendVerificationEmail();
      setPwMessage(`verification email sent to ${user.email} 📧`);
    } catch (err) {
      setPwMessage(friendlyError(err, 'Couldn’t send the verification email.'));
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await deleteAccount(usesPassword ? deletePw : undefined);
      onClose();
    } catch (err) {
      setDeleteError(friendlyError(err, 'Couldn’t delete the account. Try again.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const inputCls =
    'neo-input w-full bg-white px-3.5 min-h-[44px] text-[1rem] text-[#3F292B] placeholder:text-[#3F292B]/65';
  const labelCls = 'block text-[0.875rem] font-bold text-[#3F292B] mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3F292B]/65 flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="your profile"
    >
      <div
        className="neo-card w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5 bg-[#FFFDD0]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75">account</p>
            <h2 className="font-display text-[1.5rem] sm:text-[1.75rem] font-bold text-[#3F292B] inline-flex items-center gap-2 mt-0.5">
              <Emoji name="id" size={26} />
              <span>your profile</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="close profile"
            className="w-11 h-11 rounded-[14px] border-2 border-[#3F292B] bg-white flex items-center justify-center cursor-pointer hover:bg-[#FEFFAF]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {toast && (
          <div
            role="status"
            className="rounded-[16px] border-2 border-[#3F292B] bg-[#CAD183] px-4 py-2.5 font-bold text-[0.9375rem] text-[#3F292B]"
          >
            {toast}
          </div>
        )}

        {/* Photo + stats */}
        {pendingFile ? (
          <CropEditor
            file={pendingFile}
            busy={photoBusy}
            onCancel={() => setPendingFile(null)}
            onSave={(blob) => void handleSavePhoto(blob)}
          />
        ) : (
          <div className="neo-card-sm bg-white p-5 flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-full border-2 border-[#3F292B] shadow-[4px_4px_0_#3F292B] overflow-hidden bg-[#CDBDFF] flex items-center justify-center shrink-0">
                {photo ? (
                  <img
                    src={photo}
                    alt="your profile photo"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-display text-[2.25rem] font-bold text-[#3F292B]">{initial}</span>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES.join(',')}
                  className="hidden"
                  onChange={handlePickFile}
                />
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 font-bold text-[0.9375rem] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Camera className="w-4 h-4" />
                  <span>{photo ? 'change photo' : 'add photo'}</span>
                </button>
                {photo && (
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={() => void handleRemovePhoto()}
                    className="neo-btn bg-white text-[#3F292B] px-4 font-bold text-[0.9375rem] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{photoBusy ? 'removing…' : 'remove photo'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 flex-1">
              <div
                className="rounded-[16px] border-2 border-[#3F292B] p-2.5 text-center"
                style={{ backgroundColor: levelVisual.bgHex, color: levelVisual.textHex }}
              >
                <p className="font-display text-[1.25rem] font-bold">{level}</p>
                <p className="font-mono-label text-[0.75rem]">{levelVisual.displayLabel}</p>
              </div>
              <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FEFFAF] p-2.5 text-center">
                <p className="font-display text-[1.25rem] font-bold tabular-nums">{xp.toLocaleString()}</p>
                <p className="font-mono-label text-[0.8125rem]">xp</p>
              </div>
              <div className="rounded-[16px] border-2 border-[#3F292B] bg-[#FFBDC5] p-2.5 text-center">
                <p className="font-display text-[1.25rem] font-bold">{profile?.currentStreak ?? 0}</p>
                <p className="font-mono-label text-[0.8125rem]">day streak</p>
              </div>
              {profile?.activeBadge && (
                <div className="col-span-3 flex flex-wrap items-center gap-1.5">
                  <span className="neo-pill bg-[#CDBDFF] text-[#3F292B] px-3 py-0.5 text-[0.75rem]">
                    {profile.activeBadge}
                  </span>
                </div>
              )}
              <div className="col-span-3">
                <div className="h-3 rounded-full border-2 border-[#3F292B] bg-white overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${levelProgress.progressPct}%`,
                      backgroundColor: levelVisual.barHex,
                    }}
                  />
                </div>
                <p className="font-mono-label text-[0.8125rem] mt-1.5 text-[#3F292B]/80">
                  {levelProgress.xpRemaining.toLocaleString()} xp to level {level + 1} · member since{' '}
                  {formatMemberSince(profile?.createdAt)}
                </p>
              </div>
            </div>
          </div>
        )}
        {photoError && (
          <p role="alert" className="text-[0.875rem] font-bold text-[#670626]">
            {photoError}
          </p>
        )}

        {/* Details form */}
        <form onSubmit={handleSave} className="neo-card-sm bg-white p-5 space-y-4" noValidate>
          <h3 className="font-display text-[1.125rem] font-bold inline-flex items-center gap-2">
            <Emoji name="pencil" size={20} />
            <span>your details</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pf-name" className={labelCls}>name</label>
              <input id="pf-name" className={inputCls} value={form.name} onChange={setField('name')} maxLength={120} required />
            </div>
            <div>
              <label htmlFor="pf-username" className={labelCls}>username</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-[#3F292B]/80">@</span>
                <input
                  id="pf-username"
                  className={`${inputCls} pl-8`}
                  value={form.username}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, username: e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '') }))
                  }
                  maxLength={24}
                  placeholder="your_handle"
                  aria-describedby="pf-username-hint"
                />
              </div>
              <p id="pf-username-hint" className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 mt-1">
                3–24 chars: a–z, 0–9, . and _
              </p>
            </div>
            <div>
              <label htmlFor="pf-college" className={labelCls}>college</label>
              <input id="pf-college" className={inputCls} value={form.college} onChange={setField('college')} maxLength={120} placeholder="e.g. Medicaps University" />
            </div>
            <div>
              <label htmlFor="pf-branch" className={labelCls}>branch / course</label>
              <input id="pf-branch" className={inputCls} value={form.branch} onChange={setField('branch')} maxLength={120} placeholder="e.g. B.Tech CSE" />
            </div>
            <div>
              <label htmlFor="pf-year" className={labelCls}>year</label>
              <select id="pf-year" className={inputCls} value={form.year} onChange={setField('year')}>
                <option value="">—</option>
                {['1st year', '2nd year', '3rd year', '4th year', '5th year', 'postgrad', 'graduated'].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pf-tz" className={labelCls}>timezone</label>
              <select id="pf-tz" className={inputCls} value={form.timezone} onChange={setField('timezone')}>
                {timezones.map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="pf-bio" className={labelCls}>bio</label>
            <textarea id="pf-bio" className={`${inputCls} py-2.5 min-h-[80px]`} value={form.bio} onChange={setField('bio')} maxLength={300} placeholder="a line about you ✨" />
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80 text-right">{form.bio.length}/300</p>
          </div>
          <div>
            <label htmlFor="pf-goals" className={labelCls}>goals</label>
            <textarea id="pf-goals" className={`${inputCls} py-2.5 min-h-[80px]`} value={form.goals} onChange={setField('goals')} maxLength={500} placeholder="e.g. crack an SDE internship, 8.5+ CGPA" />
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
              sidekick uses these to personalise its help.
            </p>
          </div>
          {formError && (
            <p role="alert" className="text-[0.875rem] font-bold text-[#670626]">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="neo-btn w-full sm:w-auto bg-[#670626] text-[#FFFDD0] px-6 font-bold text-[1rem] cursor-pointer disabled:opacity-60"
          >
            {saving ? 'saving…' : 'save profile'}
          </button>
        </form>

        {/* Account / security */}
        <div className="neo-card-sm bg-white p-5 space-y-4">
          <h3 className="font-display text-[1.125rem] font-bold inline-flex items-center gap-2">
            <Emoji name="lock" size={20} />
            <span>account &amp; security</span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-label text-[0.875rem] break-all">{user.email}</span>
            {usesGoogle && <span className="neo-pill bg-[#9ABCD7] px-3 py-0.5">google sign-in</span>}
            {usesPassword && <span className="neo-pill bg-[#FEFFAF] px-3 py-0.5">email &amp; password</span>}
            {usesPassword && (
              <span className={`neo-pill px-3 py-0.5 ${user.emailVerified ? 'bg-[#CAD183]' : 'bg-[#FFBDC5]'}`}>
                {user.emailVerified ? 'verified ✓' : 'not verified'}
              </span>
            )}
          </div>

          {usesPassword && !user.emailVerified && (
            <button
              type="button"
              onClick={() => void handleVerify()}
              className="neo-btn bg-[#FEFFAF] text-[#3F292B] px-4 font-bold text-[0.9375rem] cursor-pointer"
            >
              send verification email
            </button>
          )}

          {usesPassword && (
            <form onSubmit={handleChangePassword} noValidate className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
              <div>
                <label htmlFor="pf-cur-pw" className={labelCls}>current password</label>
                <input id="pf-cur-pw" type="password" autoComplete="current-password" className={inputCls} value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} />
              </div>
              <div>
                <label htmlFor="pf-new-pw" className={labelCls}>new password</label>
                <input id="pf-new-pw" type="password" autoComplete="new-password" minLength={8} className={inputCls} value={newPw} onChange={(e) => setNewPw(e.target.value)} />
              </div>
              <button
                type="submit"
                disabled={pwBusy}
                className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 font-bold text-[0.9375rem] cursor-pointer disabled:opacity-60"
              >
                {pwBusy ? 'updating…' : 'change'}
              </button>
            </form>
          )}
          {pwMessage && (
            <p role="status" className="text-[0.875rem] font-bold text-[#670626]">
              {pwMessage}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                void signOutUser();
              }}
              className="neo-btn bg-[#FFBDC5] text-[#3F292B] px-4 font-bold text-[0.9375rem] inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>sign out</span>
            </button>

            <div className="flex flex-wrap items-center gap-3 text-[0.875rem] font-bold">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  navigate('/privacy');
                }}
                className="underline text-[#670626] min-h-[44px] inline-flex items-center px-1"
              >
                privacy policy
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  onClose();
                  navigate('/terms');
                }}
                className="underline text-[#670626] min-h-[44px] inline-flex items-center px-1"
              >
                terms &amp; conditions
              </a>
            </div>
          </div>
        </div>

        {/* My support & private wellbeing controls */}
        <div className="neo-card-sm bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-[1.125rem] font-bold inline-flex items-center gap-2">
              <Emoji name="seedling" size={20} />
              <span>my support</span>
            </h3>
            <span className="neo-pill bg-[#E7F6E7] text-[#3F292B] px-3 py-0.5">private · owner-only</span>
          </div>
          <p className="text-[0.875rem] text-[#3F292B]/80 font-medium">
            optional preferences to tailor how gentle and supportive Unprocrastinate feels. never
            shared or sent to analytics.
          </p>

          {supportProfile && onToggleSupport && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {SUPPORT_OPTIONS.map((opt) => {
                const active = supportProfile[opt.key];
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void onToggleSupport(opt.key)}
                    className={`text-left rounded-[14px] border-2 border-[#3F292B] p-3 min-h-[52px] flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                      active ? 'bg-[#FEFFAF]' : 'bg-[#FFFDD0]/40 hover:bg-[#FFFDD0]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Emoji emoji={opt.emoji} size={20} />
                      <span className="font-bold text-[0.875rem] text-[#3F292B] truncate">
                        {opt.label}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-6 h-6 rounded-[6px] border-2 border-[#3F292B] flex items-center justify-center text-[0.75rem] font-extrabold shrink-0 ${
                        active ? 'bg-[#004F49] text-[#FFFDD0]' : 'bg-white text-transparent'
                      }`}
                    >
                      ✓
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {onSaveCampusCounselling && (
            <div className="border-t-2 border-dashed border-[#3F292B]/20 pt-4 space-y-2.5">
              <p className="font-bold text-[0.9375rem] text-[#3F292B]">
                campus counselling contact
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={campusName}
                  onChange={(e) => setCampusName(e.target.value)}
                  placeholder="centre name"
                  maxLength={120}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={campusContact}
                  onChange={(e) => setCampusContact(e.target.value)}
                  placeholder="phone or email"
                  maxLength={160}
                  className={inputCls}
                />
                <input
                  type="text"
                  value={campusHours}
                  onChange={(e) => setCampusHours(e.target.value)}
                  placeholder="hours / room"
                  maxLength={120}
                  className={inputCls}
                />
              </div>
              <button
                type="button"
                disabled={campusBusy}
                onClick={async () => {
                  setCampusBusy(true);
                  setWellbeingMessage(null);
                  try {
                    await onSaveCampusCounselling({
                      name: campusName,
                      contact: campusContact,
                      hours: campusHours,
                    });
                    setWellbeingMessage('campus counselling contact saved');
                  } catch (err) {
                    setWellbeingMessage(friendlyError(err, 'couldn’t save contact.'));
                  } finally {
                    setCampusBusy(false);
                  }
                }}
                className="neo-btn bg-[#004F49] text-[#FFFDD0] px-4 font-bold text-[0.875rem] cursor-pointer disabled:opacity-60"
              >
                {campusBusy ? 'saving…' : 'save counselling contact'}
              </button>
            </div>
          )}

          <div className="border-t-2 border-dashed border-[#3F292B]/20 pt-4 space-y-2.5">
            {!confirmWellbeingDelete ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[0.875rem] text-[#3F292B]/80">
                  remove all saved support choices, sleep logs/worries, accessibility settings, and campus counselling info anytime.
                </p>
                <button
                  type="button"
                  onClick={() => setConfirmWellbeingDelete(true)}
                  className="min-h-[44px] px-4 rounded-[12px] border-2 border-[#670626] bg-white text-[#670626] font-bold text-[0.875rem] cursor-pointer"
                >
                  delete my wellbeing data
                </button>
              </div>
            ) : (
              <div className="rounded-[14px] border-2 border-[#670626] bg-[#FFE9EC] p-3.5 space-y-2.5">
                <p className="text-[0.875rem] font-bold text-[#670626]">
                  delete all saved wellbeing data (support choices, sleep schedule/logs/worries, accessibility settings, and campus counselling contact)?
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={wellbeingBusy}
                    onClick={async () => {
                      setWellbeingBusy(true);
                      setWellbeingMessage(null);
                      try {
                        await deleteWellbeingData();
                        setCampusName('');
                        setCampusContact('');
                        setCampusHours('');
                        setConfirmWellbeingDelete(false);
                        setWellbeingMessage('your wellbeing data has been deleted.');
                      } catch (err) {
                        setWellbeingMessage(friendlyError(err, 'couldn’t delete wellbeing data.'));
                      } finally {
                        setWellbeingBusy(false);
                      }
                    }}
                    className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 font-bold text-[0.875rem] cursor-pointer disabled:opacity-60"
                  >
                    {wellbeingBusy ? 'deleting…' : 'yes, delete wellbeing data'}
                  </button>
                  <button
                    type="button"
                    disabled={wellbeingBusy}
                    onClick={() => setConfirmWellbeingDelete(false)}
                    className="min-h-[44px] px-4 rounded-[12px] border-2 border-[#3F292B] bg-white text-[#3F292B] font-bold text-[0.875rem] cursor-pointer"
                  >
                    cancel
                  </button>
                </div>
              </div>
            )}
            {wellbeingMessage && (
              <p role="status" className="text-[0.875rem] font-bold text-[#004F49]">
                {wellbeingMessage}
              </p>
            )}
            <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/75 leading-relaxed">
              {WELLBEING_DISCLAIMER}
            </p>
          </div>
        </div>

        {/* Accessibility & Reading-Friendly */}
        {accessibilitySettings && onSaveAccessibility && (
          <div className="neo-card-sm bg-white p-5 space-y-4">
            <AccessibilitySettingsPanel
              settings={accessibilitySettings}
              onSave={onSaveAccessibility}
            />
          </div>
        )}

        {extraSection}

        {/* Danger zone */}
        <div className="rounded-[24px] border-2 border-[#670626] bg-[#FFE9EC] p-5 space-y-3">
          <h3 className="font-display text-[1.125rem] font-bold text-[#670626] inline-flex items-center gap-2">
            <Emoji name="warning" size={20} />
            <span>delete account</span>
          </h3>
          {!deleteOpen ? (
            <>
              <p className="text-[0.9375rem] text-[#3F292B]">
                permanently deletes your profile, tasks, habits, events, chats, wellbeing data, and all other data. this can’t be undone.
              </p>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="neo-btn bg-white text-[#670626] px-4 font-bold text-[0.9375rem] cursor-pointer"
              >
                delete my account…
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="pf-del-confirm" className={labelCls}>
                  type <span className="font-mono-label">delete</span> to confirm
                </label>
                <input id="pf-del-confirm" className={inputCls} value={deleteConfirm} onChange={(e) => setDeleteConfirm(e.target.value)} autoComplete="off" />
              </div>
              {usesPassword ? (
                <div>
                  <label htmlFor="pf-del-pw" className={labelCls}>your password</label>
                  <input id="pf-del-pw" type="password" autoComplete="current-password" className={inputCls} value={deletePw} onChange={(e) => setDeletePw(e.target.value)} />
                </div>
              ) : (
                <p className="font-mono-label text-[0.8125rem] text-[#3F292B]/80">
                  you’ll confirm with a Google pop-up.
                </p>
              )}
              {deleteError && (
                <p role="alert" className="text-[0.875rem] font-bold text-[#670626]">
                  {deleteError}
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setDeleteOpen(false)}
                  disabled={deleteBusy}
                  className="neo-btn bg-white text-[#3F292B] px-4 font-bold text-[0.9375rem] cursor-pointer"
                >
                  keep my account
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteAccount()}
                  disabled={
                    deleteBusy || deleteConfirm.trim().toLowerCase() !== 'delete' || (usesPassword && !deletePw)
                  }
                  className="neo-btn bg-[#670626] text-[#FFFDD0] px-4 font-bold text-[0.9375rem] cursor-pointer disabled:opacity-50"
                >
                  {deleteBusy ? 'deleting everything…' : 'permanently delete'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
