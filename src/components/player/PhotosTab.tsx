import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Columns2, ImagePlus, Trash2, Upload, ZoomIn } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { translatePose } from '../../i18n/translations';
import type { PlayerPhoto } from '../../types';
import { formatDateShort } from '../../utils/format';
import { compressImageFile } from '../../utils/imageCompress';

const PhotoLightbox = lazy(() =>
  import('../PhotoLightbox').then((m) => ({ default: m.PhotoLightbox })),
);

interface PhotosTabProps {
  playerId: number;
  photos: PlayerPhoto[];
  currentWeight?: number | null;
  onUpdated: () => void;
}

export const PhotosTab: React.FC<PhotosTabProps> = ({ playerId, photos, currentWeight, onUpdated }) => {
  const { lang, notify, confirmAction } = useAuth();
  const isKu = lang === 'ku';

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [pose, setPose] = useState('Front');
  const [takenDate, setTakenDate] = useState(new Date().toISOString().slice(0, 10));
  const [weightKg, setWeightKg] = useState(currentWeight ? String(currentWeight) : '');
  const [notes, setNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const [lightboxPhoto, setLightboxPhoto] = useState<PlayerPhoto | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [leftPhotoId, setLeftPhotoId] = useState<number | null>(photos[photos.length - 1]?.id ?? null);
  const [rightPhotoId, setRightPhotoId] = useState<number | null>(photos[0]?.id ?? null);

  const previews = useMemo(
    () =>
      selectedFiles.map((file) => ({
        name: file.name,
        url: URL.createObjectURL(file),
      })),
    [selectedFiles],
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const acceptFiles = (list: FileList | File[]) => {
    const valid = Array.from(list).filter((f) => ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(f.type.toLowerCase()));
    if (valid.length === 0) {
      notify(isKu ? 'تەنها وێنەی JPG و PNG و WEBP ڕێگەپێدراوە.' : 'Only JPG, PNG, and WEBP images are allowed.', 'error');
      return;
    }
    setSelectedFiles(valid);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      notify(isKu ? 'تکایە لانیکەم یەک وێنە هەڵبژێرە.' : 'Please select at least one photo.', 'error');
      return;
    }

    setUploading(true);
    try {
      const processed = await Promise.all(selectedFiles.map((f) => compressImageFile(f)));
      const formData = new FormData();
      for (const f of processed) formData.append('photos', f);
      formData.append('pose', pose);
      formData.append('takenDate', takenDate);
      if (weightKg) formData.append('weightKg', weightKg);
      if (notes) formData.append('notes', notes);

      await api.post(`/api/players/${playerId}/photos`, formData);
      notify(isKu ? `${processed.length} وێنە بارکرا.` : `Uploaded ${processed.length} photo(s).`, 'success');
      setSelectedFiles([]);
      setNotes('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async (photoId: number) => {
    const ok = await confirmAction({
      message: isKu ? 'ئەم وێنەیە بسڕدرێتەوە؟' : 'Delete this body photo?',
      confirmLabel: isKu ? 'سڕینەوە' : 'Delete',
    });
    if (!ok) return;
    try {
      await api.delete(`/api/players/${playerId}/photos/${photoId}`);
      notify(isKu ? 'وێنە سڕایەوە.' : 'Photo deleted.', 'info');
      onUpdated();
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const leftPhoto = photos.find((p) => p.id === leftPhotoId) || photos[photos.length - 1] || null;
  const rightPhoto = photos.find((p) => p.id === rightPhotoId) || photos[0] || null;

  return (
    <div className="space-y-5">
      <form onSubmit={handleUpload} className="calm-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#17201D] dark:text-white">
            {isKu ? 'وێنەکانی لەش' : 'Body Photos'}
          </h3>
          {photos.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareMode((prev) => !prev)}
              className="btn-secondary btn-sm"
            >
              <Columns2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              {compareMode
                ? isKu
                  ? 'داخستنی بەراورد'
                  : 'Close Comparison'
                : isKu
                  ? 'بەراوردکردن'
                  : 'Compare Photos'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12 lg:items-center">
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files?.length) acceptFiles(e.dataTransfer.files);
            }}
            className={`flex h-[36px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-3 text-xs font-semibold transition lg:col-span-4 ${
              dragActive
                ? 'border-teal-600 bg-teal-50/70 text-teal-800 dark:bg-teal-950/50 dark:text-teal-200'
                : 'border-[#CFD7CD] bg-[#F6F8F5] text-[#2A3531] hover:border-teal-600 dark:border-white/15 dark:bg-white/[0.03] dark:text-white'
            }`}
          >
            <ImagePlus className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
            <span className="truncate">
              {selectedFiles.length > 0
                ? `${selectedFiles.length} ${isKu ? 'وێنە' : 'selected'}`
                : isKu
                  ? 'وێنە ڕابکێشە یان هەڵبژێرە'
                  : 'Drop or choose JPG · PNG · WEBP'}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                if (e.target.files?.length) acceptFiles(e.target.files);
              }}
              className="hidden"
            />
          </label>

          <select value={pose} onChange={(e) => setPose(e.target.value)} className="calm-input calm-input-sm lg:col-span-2">
            <option value="Front">{translatePose('Front', lang)}</option>
            <option value="Back">{translatePose('Back', lang)}</option>
            <option value="Left Side">{translatePose('Left Side', lang)}</option>
            <option value="Right Side">{translatePose('Right Side', lang)}</option>
            <option value="Upper Body">{translatePose('Upper Body', lang)}</option>
            <option value="Lower Body">{translatePose('Lower Body', lang)}</option>
            <option value="Check-in">{translatePose('Check-in', lang)}</option>
          </select>

          <input
            type="date"
            value={takenDate}
            onChange={(e) => setTakenDate(e.target.value)}
            className="calm-input calm-input-sm lg:col-span-2"
          />

          <input
            type="number"
            step="0.1"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder={isKu ? 'کێش (kg)' : 'Weight (kg)'}
            className="calm-input calm-input-sm lg:col-span-1"
          />

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isKu ? 'تێبینی...' : 'Note...'}
            className="calm-input calm-input-sm lg:col-span-2"
          />

          <button type="submit" disabled={uploading} className="btn-primary btn-sm lg:col-span-1">
            <Upload className="h-3.5 w-3.5" />
            {uploading ? '...' : isKu ? 'بارکردن' : 'Add'}
          </button>
        </div>

        {previews.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EAECE8] pt-3 dark:border-white/[0.06]">
            {previews.map((prev, idx) => (
              <div
                key={`${prev.name}-${idx}`}
                className="relative h-14 w-14 overflow-hidden rounded-xl border border-[#DCE1DA] bg-[#141918] dark:border-white/10"
              >
                <img src={prev.url} alt={prev.name} className="h-full w-full object-cover" />
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                setSelectedFiles([]);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="cursor-pointer rounded-xl px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
            >
              {isKu ? 'پاککردنەوە' : 'Clear'}
            </button>
          </div>
        )}
      </form>

      {compareMode && photos.length >= 2 && leftPhoto && rightPhoto && (
        <div className="calm-card border-teal-500/40 p-5">
          <h3 className="mb-3 text-sm font-bold text-[#17201D] dark:text-white">
            {isKu ? 'بەراوردکردنی پێش و پاش' : 'Before · After Comparison'}
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              { label: isKu ? 'پێش' : 'Before', selected: leftPhoto, onChange: setLeftPhotoId },
              { label: isKu ? 'پاش' : 'After', selected: rightPhoto, onChange: setRightPhotoId },
            ].map((side, idx) => (
              <div key={idx} className="calm-surface space-y-2.5 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-700 dark:text-teal-400">{side.label}</span>
                  <select
                    value={side.selected.id}
                    onChange={(e) => side.onChange(Number(e.target.value))}
                    className="calm-input calm-input-sm !w-auto"
                  >
                    {photos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {formatDateShort(p.taken_date, lang)} · {translatePose(p.pose, lang)}{' '}
                        {p.weight_kg ? `(${p.weight_kg}kg)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex h-72 items-center justify-center overflow-hidden rounded-2xl bg-[#111514]">
                  <img
                    src={`/api/players/${playerId}/photos/${side.selected.id}/file`}
                    alt={side.selected.pose}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-[#47544F] dark:text-[#C4D0CC]">
                  <span>
                    {translatePose(side.selected.pose, lang)} · {formatDateShort(side.selected.taken_date, lang)}
                  </span>
                  <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400" dir="ltr">
                    {side.selected.weight_kg ? `${side.selected.weight_kg} kg` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {photos.length === 0 ? (
        <div className="calm-card border-dashed p-12 text-center text-sm text-[#6B7974]">
          {isKu ? 'هێشتا هیچ وێنەیەک دانەنراوە.' : 'No body photos uploaded yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {photos.map((photo) => (
            <div key={photo.id} className="calm-card group overflow-hidden">
              <div
                onClick={() => setLightboxPhoto(photo)}
                className="relative h-60 cursor-pointer overflow-hidden bg-[#121615]"
              >
                <img
                  src={`/api/players/${playerId}/photos/${photo.id}/file`}
                  alt={`${photo.pose} check-in`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute start-3 top-3 rounded-full bg-[#111514]/80 px-2.5 py-0.5 text-[11px] font-bold text-teal-300 backdrop-blur">
                  {translatePose(photo.pose, lang)}
                </span>
                <div className="absolute end-3 bottom-3 rounded-xl bg-[#111514]/75 p-1.5 text-white opacity-0 transition group-hover:opacity-100">
                  <ZoomIn className="h-4 w-4" />
                </div>
              </div>

              <div className="p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#17201D] dark:text-white">{formatDateShort(photo.taken_date, lang)}</span>
                  <span className="font-mono-num font-bold text-teal-700 dark:text-teal-400" dir="ltr">
                    {photo.weight_kg ? `${photo.weight_kg} kg` : ''}
                  </span>
                </div>
                {photo.notes && (
                  <p className="mt-1 line-clamp-1 text-xs text-[#6B7974] dark:text-[#96A49F]">{photo.notes}</p>
                )}
                <div className="mt-2.5 flex items-center justify-between border-t border-[#EAECE8] pt-2 text-[11px] text-[#7D8A85] dark:border-white/[0.06]">
                  <span>{photo.uploaded_by_name || (isKu ? 'ڕاهێنەر' : 'Coach')}</span>
                  <button
                    type="button"
                    onClick={() => void handleDeletePhoto(photo.id)}
                    className="inline-flex cursor-pointer items-center gap-1 text-rose-600 hover:text-rose-700 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightboxPhoto && (
        <Suspense fallback={null}>
          <PhotoLightbox playerId={playerId} photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
        </Suspense>
      )}
    </div>
  );
};
