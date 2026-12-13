import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { translatePose } from '../i18n/translations';
import type { PlayerPhoto } from '../types';
import { formatDateShort } from '../utils/format';

interface PhotoLightboxProps {
  playerId: number;
  photo: PlayerPhoto | null;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({ playerId, photo, onClose }) => {
  const { lang } = useAuth();

  useEffect(() => {
    if (!photo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photo, onClose]);

  if (!photo) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0d1110]/90 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute end-5 top-5 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20"
        aria-label="Close photo"
      >
        <X className="h-6 w-6" />
      </button>

      <div className="flex max-h-[92vh] max-w-4xl flex-col items-center gap-3">
        <img
          src={`/api/players/${playerId}/photos/${photo.id}/file`}
          alt={`${photo.pose} check-in`}
          className="max-h-[78vh] w-auto rounded-3xl border border-white/15 object-contain shadow-2xl"
        />
        <div className="rounded-2xl bg-[#191F1D]/95 px-6 py-3 text-center text-sm text-white ring-1 ring-white/15">
          <div className="font-bold">
            {translatePose(photo.pose, lang)} · {formatDateShort(photo.taken_date, lang)}
            {photo.weight_kg ? (
              <>
                {' · '}
                <span dir="ltr" className="inline-block">
                  {photo.weight_kg} kg
                </span>
              </>
            ) : (
              ''
            )}
          </div>
          {photo.notes && <div className="mt-1 text-xs text-stone-300">{photo.notes}</div>}
        </div>
      </div>
    </div>
  );
};
