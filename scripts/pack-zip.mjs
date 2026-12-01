import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const rootDir = path.resolve('d:/collectLabel');
const distDir = path.join(rootDir, 'dist');
const releaseDir = path.join(rootDir, 'release');
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const zipName = `lumina-tab-v${pkg.version}.zip`;
const outPath = path.join(releaseDir, zipName);

if (!fs.existsSync(path.join(distDir, 'manifest.json'))) {
  console.error('Error: dist/manifest.json not found. Run `npm run build` first.');
  process.exit(1);
}

fs.mkdirSync(releaseDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function collectFiles(dir, base = '') {
  const entries = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = base ? `${base}/${name}` : name; // Always POSIX forward slashes for CWS!
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      entries.push(...collectFiles(full, rel));
    } else if (stat.isFile()) {
      entries.push({ full, rel, stat });
    }
  }
  return entries;
}

function toDosTimeDate(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function createZip(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const raw = fs.readFileSync(file.full);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const nameBuf = Buffer.from(file.rel, 'utf8');
    const crc = crc32(raw);
    const { dosTime, dosDate } = toDosTimeDate(file.stat.mtime);

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4);         // version needed
    localHeader.writeUInt16LE(0x0800, 6);     // UTF-8 flag
    localHeader.writeUInt16LE(8, 8);          // deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);         // extra len

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);       // version made by
    centralHeader.writeUInt16LE(20, 6);       // version needed
    centralHeader.writeUInt16LE(0x0800, 8);   // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10);       // deflate
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);       // extra len
    centralHeader.writeUInt16LE(0, 32);       // comment len
    centralHeader.writeUInt16LE(0, 34);       // disk start
    centralHeader.writeUInt16LE(0, 36);       // internal attrs
    centralHeader.writeUInt32LE(0, 38);       // external attrs
    centralHeader.writeUInt32LE(offset, 42);  // relative offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

const files = collectFiles(distDir);
const zipBuffer = createZip(files);
fs.writeFileSync(outPath, zipBuffer);

console.log(`Packed ${files.length} files into ${outPath} (${(zipBuffer.length / 1024).toFixed(1)} KB)`);
for (const f of files) {
  console.log(`  - ${f.rel}`);
}
