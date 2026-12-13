const base = '/api/v1/auth';
export function googleLogin(next = '/account') { window.location.assign(base + '/google?next=' + encodeURIComponent(next)); }
let pending;
export function loadIdentity() {
  if (!pending) pending = (async () => {
    let response = await fetch(base + '/me');
    if (response.status === 401) {
      const refresh = await fetch(base + '/refresh', { method: 'POST' });
      if (refresh.ok) response = await fetch(base + '/me');
    }
    return response.ok ? response.json() : null;
  })().finally(() => { pending = null; });
  return pending;
}
export async function signOut() {
  const response = await fetch(base + '/logout', { method: 'POST' });
  if (!response.ok) throw new Error('Logout failed');
  window.location.assign('/login');
}
