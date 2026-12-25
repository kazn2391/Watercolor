import { createHash, randomBytes } from 'crypto';
import { supabaseAdmin } from './supabase';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.watercolorclipart.org';

function base64url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Pinterest izin sayfasinin adresi. */
export async function pinterestIzinAdresi(): Promise<string> {
  const codeVerifier = base64url(randomBytes(32));
  const codeChallenge = base64url(createHash('sha256').update(codeVerifier).digest());
  const state = base64url(randomBytes(16));

  const db = supabaseAdmin();
  const { error } = await db.from('pinterest_oauth').upsert({
    id: 1,
    code_verifier: codeVerifier,
    oauth_state: state,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'id' });
  if (error) throw new Error('Veritabani: ' + error.message);

  const redirectUri = SITE_URL + '/api/pinterest/callback';
  const scope = 'boards:read,boards:write,pins:read,pins:write,user_accounts:read';
  const appId = process.env.PINTEREST_APP_ID || '';
  if (!appId) throw new Error('Vercel ayarlarinda PINTEREST_APP_ID yok');

  const authUrl =
    'https://www.pinterest.com/oauth/?response_type=code' +
    '&redirect_uri=' + encodeURIComponent(redirectUri) +
    '&scope=' + encodeURIComponent(scope) +
    '&client_id=' + encodeURIComponent(appId) +
    '&state=' + encodeURIComponent(state) +
    '&code_challenge=' + encodeURIComponent(codeChallenge) +
    '&code_challenge_method=S256';

  return authUrl;
}
