export function readServerEnv(env = process.env) {
  const host = (env.HOST ?? '127.0.0.1').trim();
  const port = env.PORT ?? '3000';

  if (!host || /\s/.test(host)) {
    throw new Error('HOST must be a nonempty hostname or IP address.');
  }
  if (!/^\d+$/.test(port) || Number(port) > 65535) {
    throw new Error('PORT must be an integer from 0 through 65535.');
  }

  return { host, port: Number(port) };
}
