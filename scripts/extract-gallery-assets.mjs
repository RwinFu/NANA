import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, basename, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

const root = process.cwd();
const archivePath = resolve(root, 'gallery-assets/Castle-Photos-Assets.zip');
const outputDir = resolve(root, 'nocturnal-public/memories');
const expected = [
  'friends-art.jpg', 'friends-clay.jpg', 'friends-cowboy.jpg', 'friends-eyes.jpg',
  'friends-gilt.jpg', 'friends-glasses.jpg', 'friends-pixel.jpg', 'friends-roses.jpg',
  'friends-shoes.jpg', 'friends-swing.jpg',
];

const zip = await readFile(archivePath);
let eocd = -1;
for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i -= 1) {
  if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
}
if (eocd < 0) throw new Error(`Invalid ZIP archive: end-of-central-directory record not found (${archivePath})`);
const entryCount = zip.readUInt16LE(eocd + 10);
let cursor = zip.readUInt32LE(eocd + 16);
const found = new Map();

for (let i = 0; i < entryCount; i += 1) {
  if (zip.readUInt32LE(cursor) !== 0x02014b50) throw new Error(`Invalid ZIP central-directory entry ${i}`);
  const method = zip.readUInt16LE(cursor + 10);
  const compressedSize = zip.readUInt32LE(cursor + 20);
  const uncompressedSize = zip.readUInt32LE(cursor + 24);
  const nameLength = zip.readUInt16LE(cursor + 28);
  const extraLength = zip.readUInt16LE(cursor + 30);
  const commentLength = zip.readUInt16LE(cursor + 32);
  const localOffset = zip.readUInt32LE(cursor + 42);
  const name = zip.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
  cursor += 46 + nameLength + extraLength + commentLength;

  if (!expected.includes(name)) continue;
  if (basename(name) !== name || name.includes('/') || name.includes(String.fromCharCode(92))) throw new Error(`Unsafe archive path: ${name}`);
  if (zip.readUInt32LE(localOffset) !== 0x04034b50) throw new Error(`Invalid local ZIP header for ${name}`);
  const localNameLength = zip.readUInt16LE(localOffset + 26);
  const localExtraLength = zip.readUInt16LE(localOffset + 28);
  const dataStart = localOffset + 30 + localNameLength + localExtraLength;
  const compressed = zip.subarray(dataStart, dataStart + compressedSize);
  let data;
  if (method === 0) data = Buffer.from(compressed);
  else if (method === 8) data = inflateRawSync(compressed);
  else throw new Error(`Unsupported ZIP compression method ${method} for ${name}`);
  if (data.length !== uncompressedSize) throw new Error(`Size mismatch while extracting ${name}`);
  found.set(name, data);
}

const missing = expected.filter((name) => !found.has(name));
if (missing.length) throw new Error(`Gallery ZIP is missing required photos: ${missing.join(', ')}`);
await mkdir(outputDir, { recursive: true });
for (const name of expected) await writeFile(join(outputDir, name), found.get(name));
console.log(`Extracted and verified ${expected.length} castle photos into ${outputDir}`);
