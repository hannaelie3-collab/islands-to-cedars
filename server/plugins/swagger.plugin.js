import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

export async function registerSwagger(app) {
  await app.register(swagger, {
    openapi: { info: { title: 'Islands to Cedars API', version: '0.1.0' } },
  });
}

export async function registerSwaggerUi(app) {
  await app.register(swaggerUi, { routePrefix: '/docs' });
}
