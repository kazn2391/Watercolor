import { google } from 'googleapis';

function getAuthClient() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

  if (!email || !rawKey) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_EMAIL veya GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY tanimsiz');
  }

  const privateKey = rawKey.replace(/\\n/g, '\n');

  const auth = new google.auth.JWT({
    email,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/drive'],
  });

  return auth;
}

function getDrive() {
  const auth = getAuthClient();
  return google.drive({ version: 'v3', auth });
}

/**
 * Drive klasorunun adini degistirir.
 */
export async function renameDriveFolder(folderId: string, newName: string): Promise<void> {
  const drive = getDrive();

  const safeName = newName
    .replace(/[\\/:*?"<>]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 240);

  await drive.files.update({
    fileId: folderId,
    requestBody: {
      name: safeName,
    },
  });
}

/**
 * Drive klasorunun mevcut adini doner.
 */
export async function getDriveFolderName(folderId: string): Promise<string> {
  const drive = getDrive();
  const res = await drive.files.get({
    fileId: folderId,
    fields: 'name',
  });
  return res.data.name || '';
}

/**
 * Drive klasorunun parent klasorunu doner.
 */
export async function getDriveFolderParent(folderId: string): Promise<string | null> {
  const drive = getDrive();
  const res = await drive.files.get({
    fileId: folderId,
    fields: 'parents',
  });
  const parents = res.data.parents;
  if (!parents || parents.length === 0) return null;
  return parents[0];
}

/**
 * Service Account ile parent klasor icinde alt klasor olusturur (varsa olanin ID'sini doner).
 * Quota gerektirmez cunku sadece klasor metadatasi, dosya degil.
 */
export async function serviceCreateOrGetSubfolder(parentFolderId: string, subfolderName: string): Promise<string> {
  const drive = getDrive();

  const safeName = subfolderName.replace(/['"]/g, '');
  const query = "'" + parentFolderId + "' in parents and name='" + safeName + "' and mimeType='application/vnd.google-apps.folder' and trashed=false";

  const listRes = await drive.files.list({
    q: query,
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  if (listRes.data.files && listRes.data.files.length > 0) {
    const existingId = listRes.data.files[0].id;
    if (existingId) return existingId;
  }

  const createRes = await drive.files.create({
    requestBody: {
      name: safeName,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentFolderId],
    },
    fields: 'id',
  });

  if (!createRes.data.id) {
    throw new Error('Service Account alt klasor olusturulamadi');
  }
  return createRes.data.id;
}

/**
 * Service Account ile bir dosyayi mevcut parent'tan baska bir klasore tasir.
 * Quota gerektirmez cunku sadece parents field'i guncelleniyor.
 * Editor yetkisi yeterli.
 */
export async function serviceMoveFile(fileId: string, fromParentId: string, toParentId: string): Promise<void> {
  const drive = getDrive();
  await drive.files.update({
    fileId,
    addParents: toParentId,
    removeParents: fromParentId,
    fields: 'id, parents',
  });
}

export async function serviceDosyaIndir(fileId: string): Promise<Buffer> {
  const res = await getDrive().files.get({ fileId, alt: 'media' }, { responseType: 'arraybuffer' });
  return Buffer.from(res.data as any);
}

export interface DriveKlasor { id: string; name: string; parents: string[] }

/** Servis hesabiyla paylasilmis BUTUN klasorler (sayfa sayfa okunur). */
export async function serviceKlasorler(): Promise<DriveKlasor[]> {
  const drive = getDrive();
  const hepsi: DriveKlasor[] = [];
  let pageToken: string | undefined;
  do {
    const r: any = await drive.files.list({
      q: "mimeType='application/vnd.google-apps.folder' and trashed=false",
      fields: 'nextPageToken, files(id, name, parents)',
      pageSize: 1000,
      pageToken,
    });
    for (const f of r.data.files || []) hepsi.push({ id: f.id, name: f.name || '', parents: f.parents || [] });
    pageToken = r.data.nextPageToken || undefined;
  } while (pageToken && hepsi.length < 20000);
  return hepsi;
}

/** Sistemin gordugu butun resimlerin yalniz klasoru ve turu. Gercek sayim icin: 50 binden fazla satir, 6 koldan okunur. */
export async function serviceResimSayimi(): Promise<{ ust: string; tur: string }[]> {
  const drive = getDrive(), o: { ust: string; tur: string }[] = [], aralik: [string, string][] = [];
  // Drive tek kolda yavas: iki haftalik dilimler ayni anda okunur
  for (let t = Date.UTC(2024, 0, 1), son = Date.now() + 86400000; t < son; t += 14 * 86400000) aralik.push([new Date(t).toISOString().slice(0, 19), new Date(t + 14 * 86400000).toISOString().slice(0, 19)]);
  aralik.unshift(['1970-01-01T00:00:00', aralik[0][0]]);
  let sira = 0;
  await Promise.all([0, 1, 2, 3, 4, 5].map(async () => {
    while (sira < aralik.length) {
      const [a, b] = aralik[sira++];
      let pageToken: string | undefined;
      do {
        let r: any;
        for (let d = 0; ; d++) {
          try {
            r = await drive.files.list({ q: "mimeType contains 'image/' and trashed=false and createdTime >= '" + a + "' and createdTime < '" + b + "'", fields: 'nextPageToken, files(mimeType, parents)', pageSize: 1000, pageToken });
            break;
          } catch (e: any) { if (d >= 4) throw e; await new Promise((z) => setTimeout(z, 1000 * 2 ** d)); }
        }
        for (const f of r.data.files || []) if (f.parents?.[0]) o.push({ ust: f.parents[0], tur: String(f.mimeType || '').replace('image/', '') });
        pageToken = r.data.nextPageToken || undefined;
      } while (pageToken);
    }
  }));
  return o;
}

/** Klasor acar (icinde dosya olmadigi icin servis hesabinin kotasini harcamaz). */
export async function serviceKlasorAc(ad: string, parentId: string): Promise<string> {
  const r = await getDrive().files.create({
    requestBody: { name: ad, mimeType: 'application/vnd.google-apps.folder', parents: [parentId] },
    fields: 'id',
  });
  if (!r.data.id) throw new Error('Drive klasoru acilamadi');
  return r.data.id;
}

/** Bir klasorun icindeki resimler ve alt klasorler (servis hesabiyla). */
export async function serviceKlasorIci(folderId: string): Promise<{ id: string; name: string; mimeType: string }[]> {
  if (!/^[a-zA-Z0-9_-]+$/.test(folderId)) throw new Error('Gecersiz klasor');
  const drive = getDrive();
  const o: { id: string; name: string; mimeType: string }[] = [];
  let pageToken: string | undefined;
  do {
    const r: any = await drive.files.list({
      q: "'" + folderId + "' in parents and trashed=false", fields: 'nextPageToken, files(id, name, mimeType)', pageSize: 1000, pageToken, orderBy: 'name_natural',
    });
    for (const f of r.data.files || []) o.push({ id: f.id, name: f.name || '', mimeType: f.mimeType || '' });
    pageToken = r.data.nextPageToken || undefined;
  } while (pageToken && o.length < 5000);
  return o;
}

/** Klasorun icindeki dosya ve alt klasorler (adiyla sirali). */
export async function serviceIcerik(folderId: string): Promise<{ id: string; name: string; mimeType: string }[]> {
  if (!/^[\w-]{10,}$/.test(folderId)) throw new Error('Drive klasor numarasi hatali');
  const drive = getDrive();
  const hepsi: { id: string; name: string; mimeType: string }[] = [];
  let pageToken: string | undefined;
  do {
    const r: any = await drive.files.list({ q: "'" + folderId + "' in parents and trashed=false", fields: 'nextPageToken, files(id, name, mimeType)', pageSize: 1000, orderBy: 'name_natural', pageToken });
    for (const f of r.data.files || []) hepsi.push({ id: f.id, name: f.name || '', mimeType: f.mimeType || '' });
    pageToken = r.data.nextPageToken || undefined;
  } while (pageToken && hepsi.length < 3000);
  return hepsi;
}

const KISAYOL = 'application/vnd.google-apps.shortcut';

/** Klasordeki kisayollar ve gosterdikleri klasorler. */
export async function serviceKisayollar(folderId: string): Promise<{ id: string; name: string; hedef: string }[]> {
  if (!/^[\w-]{5,}$/.test(folderId)) throw new Error('Drive klasor numarasi hatali');
  const drive = getDrive();
  const o: { id: string; name: string; hedef: string }[] = [];
  let pageToken: string | undefined;
  do {
    const r: any = await drive.files.list({ q: "'" + folderId + "' in parents and mimeType='" + KISAYOL + "' and trashed=false", fields: 'nextPageToken, files(id, name, shortcutDetails(targetId))', pageSize: 1000, pageToken });
    for (const f of r.data.files || []) o.push({ id: f.id, name: f.name || '', hedef: f.shortcutDetails?.targetId || '' });
    pageToken = r.data.nextPageToken || undefined;
  } while (pageToken && o.length < 10000);
  return o;
}

/** Bir klasorun kisayolunu baska klasore koyar. Kopya olusmaz, yer kaplamaz. */
export async function serviceKisayolAc(ad: string, hedefId: string, parentId: string): Promise<string> {
  const r = await getDrive().files.create({
    requestBody: { name: ad, mimeType: KISAYOL, parents: [parentId], shortcutDetails: { targetId: hedefId } } as any,
    fields: 'id',
  });
  if (!r.data.id) throw new Error('Kisayol acilamadi');
  return r.data.id;
}

/** Klasor linki olan herkese acik mi; degilse yalniz bakma izniyle acar. */
export async function serviceHerkeseAc(folderId: string): Promise<void> {
  const drive = getDrive();
  const r: any = await drive.files.get({ fileId: folderId, fields: 'permissionIds' });
  if ((r.data.permissionIds || []).some((x: string) => /^anyone/.test(x))) return;
  await drive.permissions.create({ fileId: folderId, requestBody: { role: 'reader', type: 'anyone' } });
}

export interface DriveResim { id: string; name: string; mimeType: string; en: number; boy: number; kucuk: string }

/** Klasordeki resimler (olculeriyle) ve alt klasorler. */
export async function serviceResimler(folderId: string): Promise<DriveResim[]> {
  if (!/^[\w-]{5,}$/.test(folderId)) throw new Error('Drive klasor numarasi hatali');
  const r: any = await getDrive().files.list({
    q: "'" + folderId + "' in parents and trashed=false", orderBy: 'name_natural', pageSize: 300,
    fields: 'files(id, name, mimeType, thumbnailLink, imageMediaMetadata(width, height))',
  });
  return (r.data.files || []).map((f: any) => ({ id: f.id, name: f.name || '', mimeType: f.mimeType || '', en: f.imageMediaMetadata?.width || 0, boy: f.imageMediaMetadata?.height || 0, kucuk: f.thumbnailLink || '' }));
}
