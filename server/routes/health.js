export default async function healthRoutes(app) {
  app.get('/health', {
    schema: {
      description: 'Check whether the HTTP process is running',
      response: {
        200: {
          type: 'object',
          required: ['status'],
          properties: { status: { type: 'string', const: 'ok' } },
        },
      },
    },
  }, async () => ({ status: 'ok' }));
}
