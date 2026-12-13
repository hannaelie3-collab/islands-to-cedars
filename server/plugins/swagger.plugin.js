import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import pkg from '../../package.json' with { type: 'json' };

export async function registerSwagger(app) {
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Islands to Cedars API',
        version: pkg.version,
      },
    },
  });
}

export async function registerSwaggerUi(app) {
  await app.register(swaggerUi, {
    routePrefix: '/docs',
  });
}