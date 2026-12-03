// Faithful-enough mock of expo-file-system (new + legacy) for Android semantics.
import fs from 'node:fs';
import path from 'node:path';
export const ROOT = fs.mkdtempSync('/tmp/ngsim-');
const SAF = 'content://com.android.externalstorage.documents';
fs.mkdirSync(path.join(ROOT, 'storage/appchck'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'cache'), { recursive: true });
fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
export const TREE = `${SAF}/tree/${encodeURIComponent('primary:appchck')}`;

function toPath(uri) {
  if (uri.startsWith('file://')) return decodeURI(uri.slice(7));
  if (uri.startsWith(SAF)) {
    const m = uri.match(/\/document\/([^/]+)$/) || uri.match(/\/tree\/([^/]+)$/);
    const id = decodeURIComponent(m[1]);
    return path.join(ROOT, 'storage', id.replace(/^primary:/, ''));
  }
  throw new Error('bad uri ' + uri);
}
function docUri(p) {
  const id = 'primary:' + path.relative(path.join(ROOT, 'storage'), p);
  return `${TREE}/document/${encodeURIComponent(id)}`;
}
function uriFor(p, saf) { return saf ? docUri(p) : 'file://' + p; }
function resolveParts(parts) {
  if (parts.length === 1 && typeof parts[0] === 'string') return { p: toPath(parts[0]), saf: parts[0].startsWith('content://') };
  const [base, ...rest] = parts;
  const b = typeof base === 'string' ? { p: toPath(base), saf: base.startsWith('content://') } : { p: base._p, saf: base._saf };
  return { p: path.join(b.p, ...rest), saf: b.saf };
}

class Handle {
  constructor(p) { this.fd = fs.openSync(p, 'r+'); this.pos = 0; }
  get offset() { return this.pos; } set offset(v) { this.pos = v; }
  get size() { return fs.fstatSync(this.fd).size; }
  readBytes(n) { const avail = Math.max(0, this.size - this.pos); const len = Math.min(n, avail); const b = Buffer.alloc(len); fs.readSync(this.fd, b, 0, len, this.pos); this.pos += len; return new Uint8Array(b); }
  writeBytes(d) { fs.writeSync(this.fd, Buffer.from(d.buffer, d.byteOffset, d.byteLength), 0, d.byteLength, this.pos); this.pos += d.byteLength; }
  close() { fs.closeSync(this.fd); }
}

export class File {
  constructor(...parts) { const r = resolveParts(parts); this._p = r.p; this._saf = r.saf; }
  get uri() { return uriFor(this._p, this._saf); }
  get exists() { return fs.existsSync(this._p) && fs.statSync(this._p).isFile(); }
  get size() { return fs.statSync(this._p).size; }
  create(o = {}) { if (o.intermediates) fs.mkdirSync(path.dirname(this._p), { recursive: true }); if (fs.existsSync(this._p)) throw new Error('exists'); fs.writeFileSync(this._p, ''); }
  delete() { fs.rmSync(this._p); }
  write(c, o = {}) { if (this._saf && !o.append && false) {} const data = typeof c === 'string' ? Buffer.from(c) : Buffer.from(c.buffer, c.byteOffset, c.byteLength); ((o.append && !(this._saf && process.env.BROKEN_APPEND)) ? fs.appendFileSync : fs.writeFileSync)(this._p, data); }
  bytesSync() { return new Uint8Array(fs.readFileSync(this._p)); }
  base64Sync() { return fs.readFileSync(this._p).toString('base64'); }
  copy(dest) { if (this._saf) throw new Error('SAF copy unsupported'); fs.copyFileSync(this._p, dest._p); }
  move(dest) { if (this._saf) throw new Error('SAF move unsupported'); fs.renameSync(this._p, dest._p); this._p = dest._p; }
  open() { if (this._saf) throw new Error('FileHandle on SAF unsupported'); return new Handle(this._p); }
}
export class Directory {
  constructor(...parts) { const r = resolveParts(parts); this._p = r.p; this._saf = r.saf; }
  get uri() { return uriFor(this._p, this._saf); }
  get exists() { return fs.existsSync(this._p); }
  create(o = {}) { fs.mkdirSync(this._p, { recursive: !!o.intermediates }); }
  delete() { fs.rmSync(this._p, { recursive: true }); }
  list() { return fs.readdirSync(this._p).map((n) => { const p = path.join(this._p, n); const o = Object.create((fs.statSync(p).isDirectory() ? Directory : File).prototype); o._p = p; o._saf = this._saf; return o; }); }
  createFile(name, _mime) { const p = path.join(this._p, name); fs.writeFileSync(p, ''); const f = Object.create(File.prototype); f._p = p; f._saf = this._saf; return f; }
}
const mk = (p) => { const d = Object.create(Directory.prototype); d._p = p; d._saf = false; return d; };
export const Paths = { cache: mk(path.join(ROOT, 'cache')), document: mk(path.join(ROOT, 'docs')) };
