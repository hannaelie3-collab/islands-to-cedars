// Only redirect safe document requests; never replay credentials or writes.
export function canonicalOriginDecision({ host, method, url }, appUrl) {
  const origin = new URL(appUrl).origin;
  if (typeof host === 'string' && host.toLowerCase() === new URL(origin).host.toLowerCase()) return null;
  if (!['GET', 'HEAD'].includes(method)) return { status: 421 };
  if (typeof url !== 'string' || !/^\/(?!\/)/.test(url) || /[\\\x00-\x20\x7f]/.test(url)) return { status: 400 };
  return { status: 307, location: origin + url };
}
