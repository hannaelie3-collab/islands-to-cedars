import commerceRoutes from "./routes/commerce.js";
import catalogRoutes from "./routes/catalog.js";
import {canonicalOriginDecision} from './infrastructure/auth/canonical-origin.js';
import usersRoutes from './routes/users.js';
import Fastify from 'fastify';
import {registerSwagger, registerSwaggerUi} from './plugins/swagger.plugin.js';
import auth from './plugins/auth.plugin.js';
import database from './plugins/database.plugin.js';
import ssr from './plugins/ssr.plugin.js';
import healthRoutes from './routes/health.js';
import media from './routes/media.js';
import helmet from '@fastify/helmet';

export async function buildApp(options = {}, {development = false} = {}) {
    const app = Fastify(options);

    await app.register(helmet, {
        global: true,
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: false,
    });

    app.addHook('onRequest', async (request, reply) => {
        const decision = canonicalOriginDecision({
            host: request.headers.host,
            method: request.method,
            url: request.raw.url
        }, process.env.APP_URL || 'http://localhost:3000');
        if (!decision) return;
        reply.header('Cache-Control', 'no-store');
        if (decision.location) return reply.redirect(decision.location, decision.status);
        return reply.code(decision.status).send({error: 'Invalid request origin'});
    });

    try {
        await registerSwagger(app);
        await app.register(database);
        await app.register(auth, {development});
        await app.register(usersRoutes);
        await app.register(catalogRoutes);
        await app.register(media);
        app.get('/robots.txt',async(req,reply)=>reply.type('text/plain').send(await (await import('node:fs/promises')).readFile(new URL('../public/robots.txt',import.meta.url),'utf8')));
        await app.register(commerceRoutes);
        await app.register(healthRoutes, {prefix: '/api'});
        await registerSwaggerUi(app);
        await app.register(ssr, {development});

        return app;
    } catch (error) {
        await app.close();
        throw error;
    }
}