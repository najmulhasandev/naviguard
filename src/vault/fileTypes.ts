export type FileKind = 'image' | 'video' | 'other';

export const LOCKED_SUFFIX = '.nvg';

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  heic: 'image/heic',
  heif: 'image/heif',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  pdf: 'application/pdf',
  txt: 'text/plain',
  csv: 'text/csv',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  rar: 'application/vnd.rar'
};

export function extensionOf(name: string): string {
  const i = name.lastIndexOf('.');
  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

export function isLockedName(name: string): boolean {
  return name.toLowerCase().endsWith(LOCKED_SUFFIX);
}

/** "photo.jpg.nvg" → "photo.jpg" */
export function originalName(name: string): string {
  return isLockedName(name) ? name.slice(0, -LOCKED_SUFFIX.length) : name;
}

export function mimeOf(name: string): string {
  return MIME[extensionOf(originalName(name))] ?? 'application/octet-stream';
}

export function kindOf(name: string): FileKind {
  const mime = mimeOf(name);
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  return 'other';
}

/**
 * SAF document URIs end in an encoded document id like
 * "primary%3ADCIM%2FCamera%2FIMG_1.jpg" or "0A1B-2C3D%3AMovies%2Fclip.mp4".
 */
export function nameFromUri(uri: string): string {
  const last = uri.split('/').pop() ?? uri;
  let decoded = last;
  try {
    decoded = decodeURIComponent(last);
  } catch {
    // keep raw
  }
  const parts = decoded.split(/[/:]/);
  return parts[parts.length - 1] || decoded;
}

export function formatBytes(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n / 1024;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[u]}`;
}
