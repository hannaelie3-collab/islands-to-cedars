import { JSDOM } from 'jsdom';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../server/app.js';
import { readServerEnv } from '../../server/config/env.js';

describe('application entry points', () => {
  let app;

  beforeAll(async () => {
    app = await buildApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('renders the page and serves its browser bundle', async () => {
    const page = await app.inject('/');
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('<title>Islands to Cedars</title>');
    expect(page.body).toContain('<h1>Islands to Cedars</h1>');
    const script = page.body.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    expect(script).toBeTruthy();
    expect((await app.inject(script)).statusCode).toBe(200);
  });

  it('renders a 404 page and returns 404 for unknown API routes', async () => {
    const page = await app.inject('/missing');
    expect(page.statusCode).toBe(404);
    expect(page.body).toContain('<h1>Page not found</h1>');
    expect((await app.inject('/api/missing')).json().statusCode).toBe(404);
  });

  it('hydrates the SSR markup and navigates on the client', async () => {
    const page = await app.inject('/');
    const script = page.body.match(/src="(\/assets\/[^"]+\.js)"/)[1];
    const bundle = await app.inject(script);
    const dom = new JSDOM(page.body, {
      url: 'http://localhost/',
      runScripts: 'dangerously',
      beforeParse(window) {
        window.AbortController = AbortController;
        window.Request = Request;
        window.Response = Response;
      },
    });
    const reportError = vi.spyOn(dom.window.console, 'error');

    try {
      const { document } = dom.window;
      const heading = document.querySelector('h1');
      dom.window.eval(bundle.body);
      document.querySelector('a').click();
      expect(document.querySelector('h1')).toBe(heading);
      await vi.waitFor(() => {
        expect(dom.window.location.pathname).toBe('/about');
        expect(document.querySelector('h1').textContent).toBe('About Islands to Cedars');
      });
      expect(reportError).not.toHaveBeenCalled();
    } finally {
      reportError.mockRestore();
      dom.window.close();
    }
  });

  it('serves the health endpoint and documents it in OpenAPI', async () => {
    expect((await app.inject('/api/health')).json()).toEqual({ status: 'ok' });
    const ui = await app.inject('/docs/');
    expect(ui.statusCode).toBe(200);
    expect(ui.body).toContain('swagger-ui');
    const document = await app.inject('/docs/json');
    expect(document.json().paths['/api/health'].get).toBeDefined();
    expect(Object.keys(document.json().paths)).toEqual(expect.arrayContaining(['/api/health', '/api/health/db']));
  });
});

it('serves development SSR, React Refresh and API routes through Fastify', async () => {
  const app = await buildApp({}, { development: true });
  try {
    const page = await app.inject('/about');
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('<h1>About Islands to Cedars</h1>');
    expect(page.body).toContain('/@vite/client');
    expect(page.body).toContain('/@react-refresh');
    expect((await app.inject('/client/entry-client.jsx')).headers['content-type']).toContain('javascript');
    expect((await app.inject('/api/health')).json()).toEqual({ status: 'ok' });
  } finally {
    await app.close();
  }
});

it('keeps environment files and server environment variables out of the development client', async () => {
  vi.stubEnv('VITE_TEST_SECRET', 'server-only-test-value');
  let app;
  try {
    app = await buildApp({}, { development: true });

    const envModule = await app.inject('/tests/fixtures/client-env.js');
    expect(envModule.statusCode).toBe(200);
    expect(envModule.body).toContain('import.meta.env');
    expect(envModule.body).not.toContain('server-only-test-value');
    expect((await app.inject('/.env.example')).statusCode).toBe(403);
  } finally {
    vi.unstubAllEnvs();
    await app?.close();
  }
});

it('defaults and validates server environment settings', () => {
  expect(readServerEnv({})).toEqual({ host: '127.0.0.1', port: 3000 });
  expect(readServerEnv({ HOST: '0.0.0.0', PORT: '4000' })).toEqual({ host: '0.0.0.0', port: 4000 });
  expect(() => readServerEnv({ HOST: '' })).toThrow(/HOST/);
  expect(() => readServerEnv({ PORT: '65536' })).toThrow(/PORT/);
});
