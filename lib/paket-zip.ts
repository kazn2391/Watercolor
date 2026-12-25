// Sikistirmasiz ZIP (PNG ve PDF zaten sikismis). Ek paket gerekmez.
const T = new Uint32Array(256).map((_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc(b: Buffer): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function zipYap(dosyalar: { ad: string; veri: Buffer }[]): Buffer {
  const govde: Buffer[] = [], dizin: Buffer[] = [];
  let yer = 0;
  const d = new Date();
  const saat = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5), gun = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  for (const f of dosyalar) {
    const ad = Buffer.from(f.ad, 'utf8'), c = crc(f.veri);
    const ortak = Buffer.alloc(26);
    ortak.writeUInt16LE(20, 0); ortak.writeUInt16LE(0x800, 2); ortak.writeUInt16LE(0, 4); ortak.writeUInt16LE(saat, 6); ortak.writeUInt16LE(gun, 8);
    ortak.writeUInt32LE(c, 10); ortak.writeUInt32LE(f.veri.length, 14); ortak.writeUInt32LE(f.veri.length, 18); ortak.writeUInt16LE(ad.length, 22);
    govde.push(Buffer.from([0x50, 0x4b, 3, 4]), ortak, ad, f.veri);
    const s = Buffer.alloc(14);
    s.writeUInt32LE(yer, 10);
    dizin.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), ortak, s, ad);
    yer += 30 + ad.length + f.veri.length;
  }
  const dz = Buffer.concat(dizin), son = Buffer.alloc(22);
  son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(dosyalar.length, 8); son.writeUInt16LE(dosyalar.length, 10); son.writeUInt32LE(dz.length, 12); son.writeUInt32LE(yer, 16);
  return Buffer.concat([...govde, dz, son]);
}

/** Yalniz zipYap ile yapilmis (sikistirmasiz) zip'i acar. */
export function zipAc(b: Buffer): { ad: string; veri: Buffer }[] {
  const o: { ad: string; veri: Buffer }[] = [];
  for (let i = 0; i + 30 <= b.length && b.readUInt32LE(i) === 0x04034b50;) {
    const boy = b.readUInt32LE(i + 18), n = b.readUInt16LE(i + 26), e = b.readUInt16LE(i + 28), bas = i + 30 + n + e;
    o.push({ ad: b.toString('utf8', i + 30, i + 30 + n), veri: b.subarray(bas, bas + boy) });
    i = bas + boy;
  }
  if (!o.length) throw new Error('Zip okunamadi');
  return o;
}
