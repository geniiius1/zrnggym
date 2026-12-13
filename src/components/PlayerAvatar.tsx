import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: 'h-8 w-8 rounded-xl text-[11px]',
  md: 'h-10 w-10 rounded-xl text-xs',
  lg: 'h-14 w-14 rounded-2xl text-base',
  xl: 'h-16 w-16 rounded-2xl text-lg',
};

const AVATAR_TONES = [
  'bg-teal-600 text-white',
  'bg-sky-700 text-white',
  'bg-emerald-700 text-white',
  'bg-indigo-600 text-white',
  'bg-amber-700 text-white',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

interface AvatarBoxProps {
  name: string;
  seedId: number;
  size?: AvatarSize;
  previewUrl?: string | null;
  candidates: string[];
  circular?: boolean;
}

const AvatarBox: React.FC<AvatarBoxProps> = ({
  name,
  seedId,
  size = 'md',
  previewUrl,
  candidates,
  circular = false,
}) => {
  const [idx, setIdx] = useState(0);
  const candidatesKey = candidates.join('|');

  useEffect(() => {
    setIdx(0);
  }, [candidatesKey, previewUrl]);

  const shapeClass = circular ? `${SIZE_CLASSES[size].split(' ')[0]} ${SIZE_CLASSES[size].split(' ')[1]} rounded-full ${SIZE_CLASSES[size].split(' ')[3]}` : SIZE_CLASSES[size];
  const activeSrc = previewUrl || candidates[idx];

  if (activeSrc) {
    return (
      <img
        src={activeSrc}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={() => {
          if (!previewUrl) setIdx((prev) => prev + 1);
        }}
        className={`${shapeClass} shrink-0 border border-[#DCE1DA] bg-[#161B19] object-cover object-top shadow-2xs dark:border-white/10`}
      />
    );
  }

  const toneClass = AVATAR_TONES[Math.abs(seedId) % AVATAR_TONES.length];
  const hasName = name.trim().length > 0;
  return (
    <div
      className={`${shapeClass} ${toneClass} flex shrink-0 items-center justify-center font-extrabold tracking-tight shadow-xs`}
    >
      {hasName ? getInitials(name) : <User className="h-1/2 w-1/2" />}
    </div>
  );
};

interface PlayerAvatarProps {
  name: string;
  playerId: number;
  avatarFilename?: string | null;
  photoId?: number | null;
  previewUrl?: string | null;
  size?: AvatarSize;
}

/**
 * Displays a player's dedicated profile picture, falling back to latest body photo or initials.
 */
export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  name,
  playerId,
  avatarFilename,
  photoId,
  previewUrl,
  size = 'md',
}) => {
  const candidates: string[] = [];
  if (avatarFilename) {
    candidates.push(`/api/players/${playerId}/avatar?v=${encodeURIComponent(avatarFilename)}`);
  }
  if (photoId) {
    candidates.push(`/api/players/${playerId}/photos/${photoId}/file`);
  }
  return <AvatarBox name={name} seedId={playerId} size={size} previewUrl={previewUrl} candidates={candidates} />;
};

interface StaffAvatarProps {
  name: string;
  adminId: number;
  avatarFilename?: string | null;
  previewUrl?: string | null;
  size?: AvatarSize;
}

/**
 * Displays a gym admin/coach profile picture with initials fallback.
 */
export const StaffAvatar: React.FC<StaffAvatarProps> = ({
  name,
  adminId,
  avatarFilename,
  previewUrl,
  size = 'md',
}) => {
  const candidates = avatarFilename
    ? [`/api/admins/${adminId}/avatar?v=${encodeURIComponent(avatarFilename)}`]
    : [];
  return (
    <AvatarBox name={name} seedId={adminId + 7} size={size} previewUrl={previewUrl} candidates={candidates} circular />
  );
};
