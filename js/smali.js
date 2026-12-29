'use strict';

// Paths of the .smali files baksmali writes, read from the DEX class table.
function smaliNames(dex) {
  const v = new DataView(dex.buffer, dex.byteOffset, dex.byteLength);
  const u32 = o => v.getUint32(o, true);
  const strings = u32(60), types = u32(68), count = u32(96), defs = u32(100);
  return Array.from({ length: count }, (_, i) => {
    const type = u32(defs + i * 32);
    let p = u32(strings + u32(types + type * 4) * 4);
    while (dex[p++] & 0x80); // skip the length prefix
    const name = new TextDecoder().decode(dex.subarray(p, dex.indexOf(0, p)));
    return name.slice(1, -1) + '.smali';
  });
}

function crc32(data) {
  let c = -1;
  for (const byte of data) {
    c ^= byte;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

// Uncompressed ZIP, up to 65535 files: [{ name, data: Uint8Array }]
function makeZip(files) {
  if (files.length > 65535) throw new Error('Too many files for one ZIP.');
  const parts = [], central = [];
  let offset = 0;
  const header = (size, fields) => {
    const out = new Uint8Array(size), v = new DataView(out.buffer);
    for (const [at, value, width] of fields) v[width === 2 ? 'setUint16' : 'setUint32'](at, value, true);
    return out;
  };
  for (const { name, data } of files) {
    const n = new TextEncoder().encode(name), crc = crc32(data);
    const common = at => [[at, 20, 2], [at + 2, 0x800, 2], [at + 10, crc, 4], [at + 14, data.length, 4], [at + 18, data.length, 4], [at + 22, n.length, 2]];
    parts.push(header(30, [[0, 0x04034b50, 4], ...common(4)]), n, data);
    central.push(header(46, [[0, 0x02014b50, 4], [4, 20, 2], ...common(6), [42, offset, 4]]), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((sum, p) => sum + p.length, 0);
  const end = header(22, [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, offset, 4]]);
  return new Blob([...parts, ...central, end], { type: 'application/zip' });
}

if (typeof module !== 'undefined') module.exports = { smaliNames, makeZip };
