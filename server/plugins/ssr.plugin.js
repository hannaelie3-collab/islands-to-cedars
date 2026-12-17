import {CatalogItem} from '../domain/catalog/item.js';
import {publicCatalog} from '../application/catalog/service.js';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';

const clientBuild = new URL('../../dist/client/', import.meta.url);
const serverBuild = new URL('../../dist/server/entry-server.js', import.meta.url);
const sourceTemplate = new URL('../../index.html', import.meta.url);

async function productionRenderer(app) {
  const [template, { render }] = await Promise.all([
    readFile(new URL('index.html', clientBuild), 'utf8'),
    import(serverBuild.href),
  ]);

  await app.register(fastifyStatic, {
    root: fileURLToPath(clientBuild),
    wildcard: false,
    serveDotFiles: false,
    globIgnore: ['index.html', '**/index.html', 'uploads/**'],
  });

  return { render, getTemplate: () => template };
}

async function developmentRenderer(app) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: fileURLToPath(new URL('../../', import.meta.url)),
    configLoader: 'native',
    appType: 'custom',
    server: { middlewareMode: true, ws: { server: app.server } },
  });
  app.addHook('preClose', () => vite.close());

  app.addHook('onRequest', async (request, reply) => {
    await new Promise((resolve, reject) => {
      const response = reply.raw;
      function cleanup() {
        response.off('finish', handled);
        response.off('close', handled);
      }
      function handled() {
        cleanup();
        reply.hijack();
        resolve();
      }
      response.once('finish', handled);
      response.once('close', handled);
      vite.middlewares(request.raw, response, (error) => {
        cleanup();
        if (error) reject(error);
        else resolve();
      });
    });
  });

  return {
    async render(request, identity, catalog) {
      try {
        const { render } = await vite.ssrLoadModule('/client/entry-server.jsx');
        return await render(request, identity, catalog);
      } catch (error) {
        vite.ssrFixStacktrace(error);
        throw error;
      }
    },
    async getTemplate(url) {
      return vite.transformIndexHtml(url, await readFile(sourceTemplate, 'utf8'));
    },
  };
}

export default async function ssr(app, { development }) {
  const { render, getTemplate } = await (development
    ? developmentRenderer(app)
    : productionRenderer(app));

  if (!development) await app.register(fastifyStatic,{root:fileURLToPath(new URL('../../public/uploads/',import.meta.url)),prefix:'/uploads/',decorateReply:false,serveDotFiles:false});
  app.get('/*', { schema: { hide: true } }, async (request, reply) => {
    const url = new URL('http://localhost' + request.raw.url);
    if (/^\/(api|assets|docs|uploads)(\/|$)/.test(url.pathname)) {
      return reply.callNotFound();
    }

    reply.header('Cache-Control', 'private, no-store');
    const identity = await app.resolvePageIdentity(request, reply);
    if (/^\/admin(?:\/|$)/.test(url.pathname)) {
      if (!identity) return reply.redirect('/staff/login');
      const role = identity.roles.includes('admin') ? 'admin' : identity.roles.find(role => ['booking','store','accountant','chef','cleaner'].includes(role));
      const section = url.pathname.split('/')[2] || '';
      const sections = { booking: ['calendar','bookings','quotations','menu','jobs'], store: ['products','orders'], accountant: ['payments','accounting'], chef: ['jobs'], cleaner: ['jobs'] };
      if (!role || (role !== 'admin' && !['','messages','notifications',...(sections[role] || [])].includes(section))) return reply.code(403).type('text/plain').send('Access denied');
    }
    const result = await render(new Request(url, {
      method: request.method,
      headers: request.headers,
    }), identity, async key => publicCatalog(await app.orm.em.find(CatalogItem, {}), key));
    if (result instanceof Response) {
      result.headers.forEach((value, name) => reply.header(name, value));
      return reply.code(result.status).send(await result.text());
    }

    const html = (await getTemplate(request.raw.url))
      .replace('<!--app-head-->', () => result.head)
      .replace('<!--app-html-->', () => result.html);
    return reply.code(result.status).type('text/html; charset=utf-8').send(html);
  });
}
