export default async function healthRoutes(app) {
  app.get('/health', {
    schema: {
      description: 'Check whether the HTTP process is running',
      response: {
        200: {
          type: 'object',
          required: ['status'],
          properties: {
            status: { type: 'string', const: 'ok' }
          }
        }
      }
    }
  }, async () => ({ status: 'ok' }));

  app.get('/health/db', {
    schema: {
      description: 'Check database connectivity',
      tags: ['Health'],
      response: {
        200: {
          type: 'object',
          properties: {
            status: { type: 'string' },
            database: { type: 'string' }
          }
        },
        503: {
          type: 'object',
          properties: {
            status: { type: 'string' },
            database: { type: 'string' }
          }
        }
      }
    }
  }, async (request, reply) => {
    try {
      await app.orm.em.getConnection().execute('SELECT 1');

      return {
        status: 'ok',
        database: 'connected'
      };
    } catch (error) {
      request.log.error(error);

      return reply.code(503).send({
        status: 'error',
        database: 'disconnected'
      });
    }
  });
}