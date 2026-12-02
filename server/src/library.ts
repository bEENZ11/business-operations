import fs from 'node:fs';
import path from 'node:path';
import { env } from './env.js';
import type { LibraryFile } from './types.js';

/**
 * Each bot's Library: files it saved with save_file (reports, quotes, notes, CSVs). Stored on this server
 * under <data dir>/files/<botId>/. Replaces the upstream project's storage on a rented cloud computer.
 */

export const LIBRARY_ROOT = env.filesDir;

const botDir = (botId: string) => path.join(LIBRARY_ROOT, botId);

/** A safe path inside the bot's folder, or null if `rel` tries to escape it. '' means the folder itself. */
export function resolveInLibrary(botId: string, rel: string | undefined): string | null {
  const clean = (rel ?? '').replace(/^\/+|\/+$/g, '');
  if (clean && (clean.split('/').some((s) => !s || s === '.' || s === '..') || /[\0\n\r\\]/.test(clean))) return null;
  const root = botDir(botId);
  const full = path.resolve(root, clean);
  return full === root || full.startsWith(root + path.sep) ? full : null;
}

export function safeFileName(name: string): string {
  return String(name).replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '_').slice(0, 120) || 'file.txt';
}

export function saveLibraryFile(botId: string, filename: string, content: string): { name: string; path: string; size: number } {
  const name = safeFileName(filename);
  fs.mkdirSync(botDir(botId), { recursive: true });
  const full = path.join(botDir(botId), name);
  fs.writeFileSync(full, content, 'utf8');
  return { name, path: name, size: Buffer.byteLength(content) };
}

export function listLibrary(botId: string, rel: string | undefined): { status: 'ok' | 'error'; files: LibraryFile[]; error?: string } {
  const dir = resolveInLibrary(botId, rel);
  if (dir === null) return { status: 'error', files: [], error: 'bad path' };
  if (!fs.existsSync(dir)) return { status: 'ok', files: [] };
  const files = fs.readdirSync(dir, { withFileTypes: true }).map((d) => {
    const st = fs.statSync(path.join(dir, d.name));
    return { name: d.name, size: st.size, modifiedAt: st.mtimeMs, isDir: d.isDirectory() };
  });
  return { status: 'ok', files: files.sort((a, b) => Number(b.isDir) - Number(a.isDir) || b.modifiedAt - a.modifiedAt) };
}

export function deleteLibrary(botId: string) {
  fs.rmSync(botDir(botId), { recursive: true, force: true });
}
