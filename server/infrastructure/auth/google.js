import { hash } from './tokens.js';
export function safeNext(value) {
  return typeof value === 'string' && /^\/(?!\/)/.test(value) && !/[\\\x00-\x20\x7f]/.test(value) ? value : '/account';
}
export function challenge(verifier) { return Buffer.from(hash(verifier), 'hex').toString('base64url'); }
export class GoogleProvider {
  constructor({ clientId, clientSecret, callback }) { Object.assign(this, { clientId, clientSecret, callback }); }
  authorizationUrl(state, verifier) {
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({ client_id: this.clientId, redirect_uri: this.callback, response_type: 'code', scope: 'openid email profile', state, code_challenge: challenge(verifier), code_challenge_method: 'S256' });
    return url.href;
  }
  async profile(code, verifier) {
    const response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ code, code_verifier: verifier, client_id: this.clientId, client_secret: this.clientSecret, redirect_uri: this.callback, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Google token exchange failed');
    const { access_token } = await response.json();
    if (!access_token) throw new Error('Google token missing');
    const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10000) });
    if (!info.ok) throw new Error('Google profile unavailable');
    return info.json();
  }
}
