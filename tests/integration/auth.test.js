import Fastify from 'fastify';
import fp from 'fastify-plugin';
import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import authPlugin from '../../server/plugins/auth.plugin.js';

describe('Stateless JWT authentication', () => {
    let app;

    const findOne = vi.fn(() => {
        throw new Error('Unexpected database access');
    });

    const identity = {
        id: 'user-123',
        name: 'Test User',
        email: 'test@example.com',
        roles: ['customer'],
        permissions: ['profile.own.manage']
    };

    const claims = {
        ver: 2,
        sub: identity.id,
        sid: 'session-123',
        name: identity.name,
        email: identity.email,
        roles: identity.roles,
        permissions: identity.permissions
    };

    function sign(overrides = {}, options = {}) {
        return app.jwt.sign(
            {...claims, ...overrides},
            options
        );
    }

    function inject(url, token) {
        return app.inject({
            method: 'GET',
            url,
            headers: token
                ? {cookie: `itc_access=${token}`}
                : {}
        });
    }

    beforeAll(async () => {
        vi.stubEnv('APP_URL', 'https://example.test');
        vi.stubEnv('JWT_SECRET', 'test-only-secret-not-for-production-123456');
        vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client');
        vi.stubEnv('GOOGLE_CLIENT_SECRET', 'test-secret');

        app = Fastify();

        // Fail immediately if authentication accesses MariaDB.
        await app.register(fp(async instance => {
            instance.decorate('orm', {
                em: new Proxy({}, {
                    get(_, property) {
                        return (...args) => {
                            findOne(property, ...args);
                        };
                    }
                })
            });
        }, {
            name: 'database'
        }));

        await app.register(authPlugin);

        app.get('/protected', {
            preHandler: app.authenticate
        }, async request => request.identity);

        app.get('/admin', {
            preHandler: app.requirePermission('identity.manage')
        }, async () => ({ok: true}));

        app.get('/ssr-test', async (request, reply) => {
            const user = await app.resolvePageIdentity(
                request,
                reply
            );

            return {identity: user};
        });

        await app.ready();
    });

    afterAll(async () => {
        await app?.close();
        vi.unstubAllEnvs();
    });

    it('AUTH-01: accepts a valid JWT', async () => {
        const response = await inject('/protected', sign());

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual(identity);
    });

    it('AUTH-02: rejects missing JWT', async () => {
        const response = await inject('/protected');

        expect(response.statusCode).toBe(401);
    });

    it('AUTH-03: rejects expired JWT', async () => {
        const expired = sign({}, {expiresIn: -60});

        const response = await inject('/protected', expired);

        expect(response.statusCode).toBe(401);
    });

    it('AUTH-04: rejects a tampered payload', async () => {
        const [header, payload, signature] = sign().split('.');

        const modified = JSON.parse(
            Buffer.from(payload, 'base64url').toString()
        );

        modified.permissions = ['identity.manage'];

        const forged = [
            header,
            Buffer.from(JSON.stringify(modified)).toString('base64url'),
            signature
        ].join('.');

        const response = await inject('/admin', forged);

        expect(response.statusCode).toBe(401);
    });

    it('AUTH-05: rejects an invalid signature', async () => {
        const [header, payload] = sign().split('.');

        const forged = `${header}.${payload}.invalid`;

        const response = await inject('/protected', forged);

        expect(response.statusCode).toBe(401);
    });

    it('AUTH-06: rejects legacy JWT format', async () => {
        const legacy = app.jwt.sign({
            sub: identity.id,
            sid: 'session-123'
        });

        const response = await inject('/protected', legacy);

        expect(response.statusCode).toBe(401);
    });

    it('AUTH-07: rejects missing identity claims', async () => {
        const response = await inject(
            '/protected',
            sign({name: null})
        );

        expect(response.statusCode).toBe(401);
    });

    it('AUTH-08: rejects invalid permission claims', async () => {
        const response = await inject(
            '/protected',
            sign({permissions: [123]})
        );

        expect(response.statusCode).toBe(401);
    });

    it('AUTH-09: rejects Authorization header without cookie', async () => {
        const response = await app.inject({
            method: 'GET',
            url: '/protected',
            headers: {
                authorization: `Bearer ${sign()}`
            }
        });

        expect(response.statusCode).toBe(401);
    });

    it('RBAC-01: accepts the required permission', async () => {
        const response = await inject('/admin', sign({
            roles: ['admin'],
            permissions: ['identity.manage']
        }));

        expect(response.statusCode).toBe(200);
    });

    it('RBAC-02: rejects insufficient permissions', async () => {
        const response = await inject('/admin', sign());

        expect(response.statusCode).toBe(403);
    });

    it('RBAC-03: rejects empty permissions', async () => {
        const response = await inject('/admin', sign({
            permissions: []
        }));

        expect(response.statusCode).toBe(403);
    });

    it('RBAC-04: supports multiple roles and permissions', async () => {
        const response = await inject('/admin', sign({
            roles: ['customer', 'admin'],
            permissions: [
                'profile.own.manage',
                'identity.manage'
            ]
        }));

        expect(response.statusCode).toBe(200);
    });

    it('ME-01: returns identity directly from JWT', async () => {
        const response = await inject(
            '/api/v1/auth/me',
            sign()
        );

        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual(identity);
        expect(response.headers['cache-control']).toBe('no-store');
    });

    it('SSR-01: resolves authenticated identity', async () => {
        const response = await inject('/ssr-test', sign());

        expect(response.statusCode).toBe(200);
        expect(response.json().identity).toEqual(identity);
    });

    it('SSR-02: resolves anonymous identity', async () => {
        const response = await inject('/ssr-test');

        expect(response.statusCode).toBe(200);
        expect(response.json().identity).toBeNull();
    });

    it('SSR-03: prevents caching personalized responses', async () => {
        const response = await inject('/ssr-test', sign());

        expect(response.headers['cache-control']).toContain('private');
        expect(response.headers['cache-control']).toContain('no-store');
    });

    it('SEC-01: rejects cross-origin refresh', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/refresh',
            headers: {
                origin: 'https://malicious.example'
            }
        });

        expect(response.statusCode).toBe(403);
    });

    it('SEC-02: rejects cross-origin logout', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/api/v1/auth/logout',
            headers: {
                origin: 'https://malicious.example'
            }
        });

        expect(response.statusCode).toBe(403);
    });

    it('SEC-03: JWT expires after 15 minutes', () => {
        const payload = app.jwt.decode(sign());

        expect(payload.exp - payload.iat).toBe(900);
    });

    it('PERF-01: authentication performs zero database operations', async () => {
        findOne.mockClear();

        const response = await inject('/protected', sign());

        expect(response.statusCode).toBe(200);
        expect(findOne).not.toHaveBeenCalled();
    });

    it('PERF-02: authorization performs zero database operations', async () => {
        findOne.mockClear();

        const response = await inject('/admin', sign({
            permissions: ['identity.manage']
        }));

        expect(response.statusCode).toBe(200);
        expect(findOne).not.toHaveBeenCalled();
    });

    it('PERF-03: SSR performs zero authentication database operations', async () => {
        findOne.mockClear();

        const response = await inject('/ssr-test', sign());

        expect(response.statusCode).toBe(200);
        expect(findOne).not.toHaveBeenCalled();
    });

    it('PERF-04: /me performs zero database operations', async () => {
        findOne.mockClear();

        const response = await inject('/api/v1/auth/me', sign());

        expect(response.statusCode).toBe(200);
        expect(findOne).not.toHaveBeenCalled();
    });
});