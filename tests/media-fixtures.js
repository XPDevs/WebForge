const fs = require('fs');
const path = require('path');

/* Small, real media files used by the browser tests. The large test files are
   grown from these so the repository stays small and every file still opens
   in a real player. */
const FIX = path.join(__dirname, 'fixtures');
const CLIP = fs.readFileSync(path.join(FIX, 'clip.mp4'));
const FRAME = fs.readFileSync(path.join(FIX, 'sound.mp3'));

/* Grow the faststart MP4 fixture by extending its mdat box, so the header and
   metadata stay valid and the browser still opens the file. */
function bigMp4(size) {
  const buf = Buffer.alloc(size, 0);
  CLIP.copy(buf, 0);
  let o = 0;
  while (o + 8 <= CLIP.length) {
    const s = CLIP.readUInt32BE(o);
    const t = CLIP.toString('latin1', o + 4, o + 8);
    if (t === 'mdat') { buf.writeUInt32BE(size - o, o); break; }
    if (s < 8) break;
    o += s;
  }
  return buf;
}

/* Repeat the valid MP3 frames to reach a larger file size. */
function bigMp3(size) {
  return Buffer.concat(Array(Math.ceil(size / FRAME.length)).fill(FRAME)).subarray(0, size);
}

/* A valid PCM WAV file of the asked size with a quiet sine tone. */
function bigWav(size) {
  const total = size - (size % 2);
  const buf = Buffer.alloc(total, 0);
  buf.write('RIFF', 0, 'latin1');
  buf.writeUInt32LE(total - 8, 4);
  buf.write('WAVE', 8, 'latin1');
  buf.write('fmt ', 12, 'latin1');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(44100, 24);
  buf.writeUInt32LE(88200, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 'latin1');
  buf.writeUInt32LE(total - 44, 40);
  for (let i = 44; i + 1 < total; i += 2) {
    const t = (i - 44) / 2;
    buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * t / 44100) * 6000), i);
  }
  return buf;
}

function fixture(name) {
  return path.join(FIX, name);
}

module.exports = { FIX, fixture, bigMp4, bigMp3, bigWav };
