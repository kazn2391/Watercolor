import { google } from 'googleapis';
import { Readable } from 'stream';

function getOAuthClient() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;
  const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('OAuth env variables eksik');
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  oauth2Client.setCredentials({ refresh_token: refreshToken });

  return oauth2Client;
}

function getDrive() {
  const auth = getOAuthClient();
  return google.drive({ version: 'v3', auth });
}

export async function oauthCreateOrGetSubfolder(parentFolderId: string, subfolderName: string): Promise<string> {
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
    throw new Error('OAuth alt klasor olusturulamadi');
  }
  return createRes.data.id;
}

export async function oauthUploadFileToDrive(
  folderId: string,
  fileName: string,
  fileBuffer: Buffer,
  mimeType: string = 'image/png'
): Promise<string> {
  const drive = getDrive();

  const safeName = fileName.replace(/[\\/:*?"<>]/g, '-').slice(0, 240);

  const stream = Readable.from(fileBuffer);

  const res = await drive.files.create({
    requestBody: {
      name: safeName,
      parents: [folderId],
    },
    media: {
      mimeType,
      body: stream,
    },
    fields: 'id',
  });

  if (!res.data.id) {
    throw new Error('OAuth dosya yuklenemedi: ' + fileName);
  }
  return res.data.id;
}

export async function oauthDeleteFile(fileId: string): Promise<void> {
  const drive = getDrive();
  await drive.files.update({
    fileId,
    requestBody: {
      trashed: true,
    },
  });
}

/**
 * Bir dosyayi mevcut parent'tan baska bir klasore tasir.
 * fromParentId: mevcut parent klasor ID
 * toParentId: yeni parent klasor ID
 */
export async function oauthMoveFile(fileId: string, fromParentId: string, toParentId: string): Promise<void> {
  const drive = getDrive();
  await drive.files.update({
    fileId,
    addParents: toParentId,
    removeParents: fromParentId,
    fields: 'id, parents',
  });
}

/**
 * Uygulamanin kendi klasorunu acar (parentId yoksa Drive ana dizininde).
 * drive.file izni yeterli: klasoru acan uygulama oldugu icin icine yazabilir.
 */
export async function oauthKlasorAc(ad: string, parentId?: string): Promise<string> {
  const drive = getDrive();
  const res = await drive.files.create({
    requestBody: {
      name: ad.replace(/[\\/:*?"<>|]/g, '-').slice(0, 200),
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    },
    fields: 'id',
  });
  if (!res.data.id) throw new Error('Drive klasoru acilamadi: ' + ad);
  return res.data.id;
}

/**
 * Klasoru linki olan herkese okunur yapar (alicinin indirme linki icin sart)
 * ve servis hesabina duzenleme izni verir (klasor adi / Low Quality tasima icin).
 */
export async function oauthKlasorPaylas(folderId: string): Promise<void> {
  const drive = getDrive();
  await drive.permissions.create({
    fileId: folderId,
    requestBody: { role: 'reader', type: 'anyone' },
  });
  const servis = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  if (servis) {
    await drive.permissions.create({
      fileId: folderId,
      sendNotificationEmail: false,
      requestBody: { role: 'writer', type: 'user', emailAddress: servis },
    });
  }
}

/** Klasor hala duruyor mu (silinmis ya da cope atilmis olabilir). */
export async function oauthKlasorVarMi(folderId: string): Promise<boolean> {
  try {
    const res = await getDrive().files.get({ fileId: folderId, fields: 'id, trashed' });
    return !!res.data.id && !res.data.trashed;
  } catch (e: any) {
    if (e && (e.code === 404 || e.status === 404)) return false;
    throw e;
  }
}

/** Uygulamanin yukledigi dosyayi indirir. */
export async function oauthDosyaIndir(fileId: string): Promise<Buffer> {
  const res = await getDrive().files.get({ fileId, alt: 'media' }, { responseType: 'arraybuffer' });
  return Buffer.from(res.data as any);
}

/** Dosyanin icerigini degistirir; adi, yeri ve linki ayni kalir. */
export async function oauthDosyaDegistir(fileId: string, veri: Buffer, mimeType: string): Promise<void> {
  await getDrive().files.update({ fileId, media: { mimeType, body: Readable.from(veri) }, fields: 'id' });
}

export async function oauthAdDegistir(fileId: string, ad: string): Promise<void> {
  await getDrive().files.update({ fileId, requestBody: { name: ad.replace(/[\\/:*?"<>|]/g, '-').slice(0, 240) }, fields: 'id' });
}

/** Alt klasoru adiyla bulur ve yeniden adlandirir; yoksa bir sey yapmaz. */
export async function oauthAltKlasorAdi(parentId: string, eski: string, yeni: string): Promise<void> {
  const r = await getDrive().files.list({
    q: "'" + parentId + "' in parents and name='" + eski.replace(/['"]/g, '') + "' and mimeType='application/vnd.google-apps.folder' and trashed=false",
    fields: 'files(id, name)', spaces: 'drive',
  });
  for (const f of r.data.files || []) if (f.id) await oauthAdDegistir(f.id, yeni);
}
