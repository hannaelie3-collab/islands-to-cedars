import Fastify from 'fastify';
import { registerSwagger, registerSwaggerUi } from './plugins/swagger.plugin.js';
import database from './plugins/database.plugin.js';
import ssr from './plugins/ssr.plugin.js';
import healthRoutes from './routes/health.js';

export async function buildApp(options = {}, { development = false } = {}) {
  const app = Fastify(options);

  try {
    await registerSwagger(app);
    await app.register(database);
    await app.register(healthRoutes, { prefix: '/api' });
    await registerSwaggerUi(app);
    await app.register(ssr, { development });

    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}