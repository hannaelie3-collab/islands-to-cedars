import {JSDOM} from 'jsdom';
import {afterAll, beforeAll, describe, expect, it, vi} from 'vitest';
import {buildApp} from '../../server/app.js';
import {readServerEnv} from '../../server/config/env.js';

function getAppUrl() {
    return new URL(process.env.APP_URL || 'http://localhost:3000');
}

function inject(app, url) {
    return app.inject({
        method: 'GET',
        url,
        headers: {
            host: getAppUrl().host,
        },
    });
}

beforeAll(() => {
    process.env.PAYMENT_GATEWAY = 'disabled';
    process.env.JWT_SECRET ||= 'test-only-secret-not-for-production-123456';
    process.env.GOOGLE_CLIENT_ID ||= 'test-client';
    process.env.GOOGLE_CLIENT_SECRET ||= 'test-secret';
});

describe('application entry points', () => {
    let app;

    beforeAll(async () => {
        app = await buildApp();
    });

    afterAll(async () => {
        await app?.close();
    });

    it('renders the page and serves its browser bundle', async () => {
        const page = await inject(app, '/');

        expect(page.statusCode).toBe(200);
        expect(page.body).toContain('<title>Home | Islands to Cedars</title>');
        expect(page.body).toContain('<h1>A world of flavours, your way.</h1>');

        const script = page.body.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];

        expect(script).toBeTruthy();
        expect((await inject(app, script)).statusCode).toBe(200);
    });

    it('renders public catalogs without authentication and protects staff routes', async () => {
        const shop = await inject(app, '/shop');

        expect(shop.statusCode).toBe(200);
        expect(shop.body).not.toContain('Loading catalog…');
        expect(shop.body).toContain('Add to cart');
        expect(shop.headers['cache-control']).toContain('no-store');

        expect((await inject(app, '/booking')).statusCode).toBe(200);

        const staff = await inject(app, '/admin');

        expect(staff.statusCode).toBe(302);
        expect(staff.headers.location).toBe('/staff/login');
    });

    it('renders a 404 page and returns 404 for unknown API routes', async () => {
        const page = await inject(app, '/missing');

        expect(page.statusCode).toBe(404);
        expect(page.body).toContain('<h1>Page not found</h1>');

        const api = await inject(app, '/api/missing');

        expect(api.statusCode).toBe(404);
        expect(api.json().statusCode).toBe(404);
    });

    it('hydrates the SSR markup and navigates on the client', async () => {
        const page = await inject(app, '/');

        expect(page.statusCode).toBe(200);

        const script = page.body.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];

        expect(script).toBeTruthy();

        const bundle = await inject(app, script);

        expect(bundle.statusCode).toBe(200);

        const dom = new JSDOM(page.body, {
            url: getAppUrl().href,
            runScripts: 'dangerously',
      pretendToBeVisual: true,
            beforeParse(window) {
                window.AbortController = AbortController;
                window.Request = Request;
                window.Response = Response;

                window.matchMedia = (query) => ({
                    matches: false,
                    media: query,
                    onchange: null,
                    addListener() {
                    },
                    removeListener() {
                    },
                    addEventListener() {
                    },
                    removeEventListener() {
                    },
                    dispatchEvent() {
                        return true;
                    },
                });

                window.ResizeObserver = class {
                    observe() {
                    }

                    unobserve() {
                    }

                    disconnect() {
                    }
                };
            },
        });

        const reportError = vi.spyOn(dom.window.console, 'error');

        try {
            const {document} = dom.window;
            const heading = document.querySelector('h1');

            dom.window.eval(bundle.body);

            expect(document.querySelector('h1')).toBe(heading);

            document.querySelector('a[href="/about"]').click();

            await vi.waitFor(() => {
                expect(dom.window.location.pathname).toBe('/about');

                expect(document.querySelector('h1').textContent)
                    .toBe('Hospitality begins at home');
            });

            expect(reportError).not.toHaveBeenCalled();
        } finally {
            reportError.mockRestore();
            dom.window.close();
        }
    });

    it('serves the health endpoint and documents it in OpenAPI', async () => {
        const health = await inject(app, '/api/health');

        expect(health.statusCode).toBe(200);
        expect(health.json()).toEqual({status: 'ok'});

        const ui = await inject(app, '/docs/');

        expect(ui.statusCode).toBe(200);
        expect(ui.body).toContain('swagger-ui');

        const document = await inject(app, '/docs/json');

        expect(document.statusCode).toBe(200);
        expect(document.json().paths['/api/health'].get).toBeDefined();

        expect(Object.keys(document.json().paths)).toEqual(
            expect.arrayContaining([
                '/api/health',
                '/api/health/db',
            ])
        );
    });
});

it('serves development SSR, React Refresh and API routes through Fastify', async () => {
    const app = await buildApp({}, {development: true});

    try {
        const page = await inject(app, '/about');

        expect(page.statusCode).toBe(200);
        expect(page.body).toContain('<h1>Hospitality begins at home</h1>');
        expect(page.body).toContain('/@vite/client');
        expect(page.body).toContain('/@react-refresh');

        const client = await inject(app, '/client/entry-client.jsx');

        expect(client.statusCode).toBe(200);
        expect(client.headers['content-type']).toContain('javascript');

        const health = await inject(app, '/api/health');

        expect(health.statusCode).toBe(200);
        expect(health.json()).toEqual({status: 'ok'});
    } finally {
        await app.close();
    }
});

it('keeps environment files and server environment variables out of the development client', async () => {
    vi.stubEnv('VITE_TEST_SECRET', 'server-only-test-value');

    let app;

    try {
        app = await buildApp({}, {development: true});

        const envModule = await inject(app, '/tests/fixtures/client-env.js');

        expect(envModule.statusCode).toBe(200);
        expect(envModule.body).toContain('import.meta.env');
        expect(envModule.body).not.toContain('server-only-test-value');

        expect((await inject(app, '/.env.example')).statusCode).toBe(403);
    } finally {
        vi.unstubAllEnvs();
        await app?.close();
    }
});

it('defaults and validates server environment settings', () => {
    expect(readServerEnv({})).toEqual({
        host: '127.0.0.1',
        port: 3000,
    });

    expect(readServerEnv({
        HOST: '0.0.0.0',
        PORT: '4000',
    })).toEqual({
        host: '0.0.0.0',
        port: 4000,
    });

    expect(() => readServerEnv({HOST: ''})).toThrow(/HOST/);
    expect(() => readServerEnv({PORT: '65536'})).toThrow(/PORT/);
});