import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import multer from 'multer';
import type { DatabaseSync } from 'node:sqlite';
import { UPLOADS_DIR } from '../config';

export const ALLOWED_AVATAR_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_AVATAR_MIME[file.mimetype.toLowerCase()]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WEBP image files are allowed for profile pictures.'));
    }
  },
});

type AvatarTable = 'players' | 'admins';

export function removeAvatarFile(relPath: string | null | undefined): void {
  if (!relPath) return;
  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const fullPath = path.resolve(UPLOADS_DIR, relPath);
  if (fullPath.startsWith(uploadsRoot + path.sep) && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

/**
 * Replaces an entity's profile picture on disk and records its metadata in SQLite.
 */
export function saveEntityAvatar(
  db: DatabaseSync,
  table: AvatarTable,
  id: number,
  file: Express.Multer.File,
): string | null {
  const existing = db.prepare(`SELECT id, avatar_filename FROM ${table} WHERE id = ?`).get(id) as
    | { id: number; avatar_filename: string }
    | undefined;
  if (!existing) return null;

  const avatarsDir = path.join(UPLOADS_DIR, 'avatars');
  fs.mkdirSync(avatarsDir, { recursive: true });

  removeAvatarFile(existing.avatar_filename);

  const mime = file.mimetype.toLowerCase();
  const ext = ALLOWED_AVATAR_MIME[mime] || '.jpg';
  const fileName = `${table}-${id}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
  const fullPath = path.join(avatarsDir, fileName);
  fs.writeFileSync(fullPath, file.buffer);

  const relPath = `avatars/${fileName}`;
  if (table === 'players') {
    db.prepare(
      "UPDATE players SET avatar_filename = ?, avatar_mime = ?, updated_at = datetime('now') WHERE id = ?",
    ).run(relPath, mime, id);
  } else {
    db.prepare('UPDATE admins SET avatar_filename = ?, avatar_mime = ? WHERE id = ?').run(relPath, mime, id);
  }

  return relPath;
}

/**
 * Deletes an entity's stored profile picture file and clears DB references.
 */
export function deleteEntityAvatar(db: DatabaseSync, table: AvatarTable, id: number): boolean {
  const existing = db.prepare(`SELECT id, avatar_filename FROM ${table} WHERE id = ?`).get(id) as
    | { id: number; avatar_filename: string }
    | undefined;
  if (!existing) return false;

  removeAvatarFile(existing.avatar_filename);
  if (table === 'players') {
    db.prepare(
      "UPDATE players SET avatar_filename = '', avatar_mime = '', updated_at = datetime('now') WHERE id = ?",
    ).run(id);
  } else {
    db.prepare("UPDATE admins SET avatar_filename = '', avatar_mime = '' WHERE id = ?").run(id);
  }
  return true;
}

/**
 * Streams an entity's stored profile picture with ETag and 304 caching.
 */
export function serveEntityAvatar(
  req: Request,
  res: Response,
  db: DatabaseSync,
  table: AvatarTable,
  id: number,
): void {
  const row = db.prepare(`SELECT avatar_filename, avatar_mime FROM ${table} WHERE id = ?`).get(id) as
    | { avatar_filename: string; avatar_mime: string }
    | undefined;

  if (!row || !row.avatar_filename) {
    res.status(404).json({ error: 'Profile picture not found.' });
    return;
  }

  const uploadsRoot = path.resolve(UPLOADS_DIR);
  const targetPath = path.resolve(UPLOADS_DIR, row.avatar_filename);
  if (!targetPath.startsWith(uploadsRoot + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).json({ error: 'Profile picture missing on disk.' });
    return;
  }

  const etag = `W/"avatar-${table}-${id}-${path.basename(row.avatar_filename)}"`;
  res.setHeader('ETag', etag);
  res.setHeader('Content-Type', row.avatar_mime || 'image/jpeg');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=604800');
  if (row.avatar_mime === 'image/svg+xml') {
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  }
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  res.sendFile(targetPath, { dotfiles: 'allow' });
}

