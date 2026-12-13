import React, { useEffect, useMemo, useRef } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AvatarPickerProps {
  selectedFile: File | null;
  markedRemoved: boolean;
  hasExistingAvatar: boolean;
  renderPreview: (previewUrl: string | null) => React.ReactNode;
  onSelectFile: (file: File) => void;
  onClearOrRemove: () => void;
  title?: string;
}

/**
 * Compact profile picture uploader/remover reused across Player and Admin forms.
 */
export const AvatarPicker: React.FC<AvatarPickerProps> = ({
  selectedFile,
  markedRemoved,
  hasExistingAvatar,
  renderPreview,
  onSelectFile,
  onClearOrRemove,
  title,
}) => {
  const { lang } = useAuth();
  const isKu = lang === 'ku';
  const inputRef = useRef<HTMLInputElement | null>(null);

  const previewUrl = useMemo(() => (selectedFile ? URL.createObjectURL(selectedFile) : null), [selectedFile]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const showRemove = Boolean(selectedFile) || (hasExistingAvatar && !markedRemoved);

  return (
    <div className="calm-surface flex flex-wrap items-center justify-between gap-3 p-3.5">
      <div className="flex items-center gap-3">
        {renderPreview(markedRemoved ? null : previewUrl)}
        <div>
          <div className="text-xs font-bold text-[#17201D] dark:text-white">
            {title || (isKu ? 'وێنەی پرۆفایل' : 'Profile Picture')}
          </div>
          <div className="text-[11px] text-[#6B7974] dark:text-[#8E9C97]">
            {isKu ? 'وێنەی کەسی (JPG · PNG · WEBP)' : 'Optional portrait (JPG · PNG · WEBP)'}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="btn-secondary !px-3 !py-1.5 !text-xs"
        >
          <Camera className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
          {isKu ? 'هەڵبژاردنی وێنە' : 'Choose Photo'}
        </button>

        {showRemove && (
          <button
            type="button"
            onClick={() => {
              if (inputRef.current) inputRef.current.value = '';
              onClearOrRemove();
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-300 dark:hover:bg-rose-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {isKu ? 'لابردن' : 'Remove'}
          </button>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onSelectFile(file);
          }}
          className="hidden"
        />
      </div>
    </div>
  );
};

