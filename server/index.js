import { buildApp } from './app.js';
import { readServerEnv } from './config/env.js';
import {loggerOptions} from './config/logging.js';

const { host, port } = readServerEnv();
const development = process.argv.includes('--dev');
const app = await buildApp({ logger: loggerOptions }, { development });

try {
  await app.listen({ host, port });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    try {
      await app.close();
    } catch (error) {
      app.log.error(error);
      process.exitCode = 1;
    }
  });
}
