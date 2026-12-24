import { oauthDosyaIndir } from './drive-oauth-writer';
import { serviceDosyaIndir } from './drive-writer';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
}

export interface DriveFolderContents {
  folderId: string;
  files: DriveFile[];
  images: DriveFile[];
  hasPdf: boolean;
  hasPng: boolean;
  hasJpg: boolean;
  hasPngSubfolder: boolean;
  imageCount: number;
}

export function extractFolderId(url: string): string | null {
  const m1 = url.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (m1) return m1[1];
  const m2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (m2) return m2[1];
  return null;
}

export async function readDriveFolder(folderUrl: string): Promise<DriveFolderContents> {
  const folderId = extractFolderId(folderUrl);
  if (!folderId) throw new Error('Gecersiz Drive klasor linki');

  const viewUrl = 'https://drive.google.com/embeddedfolderview?id=' + folderId + '#list';
  const res = await fetch(viewUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error('Drive klasorune erisilemedi (herkese acik mi?): ' + res.status);

  const html = await res.text();

  const files: DriveFile[] = [];
  const seen = new Set<string>();
  const idRegex = /\/file\/d\/([a-zA-Z0-9_-]+)/g;
  let m;
  while ((m = idRegex.exec(html)) !== null) {
    const fid = m[1];
    if (seen.has(fid)) continue;
    seen.add(fid);
    files.push({ id: fid, name: '', mimeType: '' });
  }

  const titleRegex = /flip-entry-title[^>]*>([^<]+)</g;
  const names: string[] = [];
  while ((m = titleRegex.exec(html)) !== null) {
    names.push(m[1].trim());
  }

  for (let i = 0; i < files.length && i < names.length; i++) {
    files[i].name = names[i];
    const lower = names[i].toLowerCase();
    if (lower.endsWith('.png')) files[i].mimeType = 'image/png';
    else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) files[i].mimeType = 'image/jpeg';
    else if (lower.endsWith('.pdf')) files[i].mimeType = 'application/pdf';
    else files[i].mimeType = 'application/octet-stream';
  }

  // Klasorde alt klasor varsa (Png, Mockup) adlar bir kayabiliyordu: her adi
  // kendinden hemen onceki linkle eslestir. Sayilar tutmazsa eski yontem kalir.
  const esler: { id: string; name: string }[] = [];
  const parcaRegex = /\/(file\/d|folders)\/([a-zA-Z0-9_-]+)|flip-entry-title[^>]*>([^<]+)</g;
  let sonLink: { tur: string; id: string } | null = null;
  while ((m = parcaRegex.exec(html)) !== null) {
    if (m[2]) sonLink = { tur: m[1], id: m[2] };
    else if (sonLink) {
      if (sonLink.tur === 'file/d') esler.push({ id: sonLink.id, name: m[3].trim() });
      sonLink = null;
    }
  }
  if (esler.length === files.length && esler.every((e, i) => e.id === files[i].id)) {
    esler.forEach((e, i) => {
      const lower = e.name.toLowerCase();
      files[i].name = e.name;
      files[i].mimeType = lower.endsWith('.png') ? 'image/png'
        : lower.endsWith('.jpg') || lower.endsWith('.jpeg') ? 'image/jpeg'
        : lower.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';
    });
  }

  const images = files.filter(
    (f) => f.mimeType === 'image/png' || f.mimeType === 'image/jpeg'
  );

  const hasPdf = files.some((f) => f.mimeType === 'application/pdf');
  const hasPng = files.some((f) => f.mimeType === 'image/png');
  const hasJpg = files.some((f) => f.mimeType === 'image/jpeg');

  let hasPngSubfolder = false;
  const folderLinkRegex = /\/folders\/[a-zA-Z0-9_-]+/g;
  const hasFolderLinks = folderLinkRegex.test(html);
  if (hasFolderLinks) {
    for (const n of names) {
      if (n.toLowerCase().trim() === 'png') {
        hasPngSubfolder = true;
        break;
      }
    }
  }
  if (!hasPngSubfolder) {
    const folderTitleCheck = html.toLowerCase();
    if (folderTitleCheck.includes('>png<') || folderTitleCheck.includes('>png </')) {
      hasPngSubfolder = true;
    }
  }

  return { folderId, files, images, hasPdf, hasPng, hasJpg, hasPngSubfolder, imageCount: images.length };
}

async function herkeseAcikIndir(fileId: string): Promise<Buffer> {
  const url = 'https://drive.google.com/uc?export=download&id=' + fileId;
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, cache: 'no-store' });
  if (!res.ok) throw new Error('acik link ' + res.status);
  // Google bazen dosya yerine uyari/giris sayfasi donduruyor, bunu resim sanma
  if ((res.headers.get('content-type') || '').includes('text/html')) throw new Error('acik link dosya yerine sayfa dondurdu');
  return Buffer.from(await res.arrayBuffer());
}

/**
 * Drive dosyasini indirir. Bir yol calismazsa digerini dener:
 * acik link, uygulama izni, servis hesabi. ilkUygulama: kendi yukledigimiz dosyalar icin.
 */
export async function downloadDriveFile(fileId: string, ilkUygulama: boolean = false): Promise<Buffer> {
  const yollar: [string, (id: string) => Promise<Buffer>][] = [
    ['acik link', herkeseAcikIndir],
    ['uygulama', oauthDosyaIndir],
    ['servis', serviceDosyaIndir],
  ];
  if (ilkUygulama) yollar.unshift(yollar.splice(1, 1)[0]);
  const hatalar: string[] = [];
  for (const [ad, yol] of yollar) {
    try {
      const b = await yol(fileId);
      if (b.length > 0) return b;
      hatalar.push(ad + ': bos dosya');
    } catch (e: any) {
      hatalar.push(ad + ': ' + String(e.message || e).slice(0, 70));
    }
  }
  throw new Error('Drive dosyasi indirilemedi (' + hatalar.join(' | ') + ')');
}

export async function getDriveThumbnail(fileId: string): Promise<string> {
  const url = 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w400';
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error('Thumbnail alinamadi: ' + fileId);
  const ab = await res.arrayBuffer();
  return Buffer.from(ab).toString('base64');
}
