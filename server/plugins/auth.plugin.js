import {token} from '../infrastructure/auth/tokens.js';
import fp from 'fastify-plugin';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import {AuthService, AuthError} from '../application/identity/auth-service.js';
import {GoogleProvider, safeNext} from '../infrastructure/auth/google.js';

const prefix = '/api/v1/auth';

async function authPlugin(app, {development = false} = {}) {
    const env = process.env;

    const origin = new URL(
        env.APP_URL || 'http://localhost:3000'
    ).origin;

    const secret = env.JWT_SECRET;
    const clientId = env.GOOGLE_CLIENT_ID;
    const clientSecret = env.GOOGLE_CLIENT_SECRET;

    const callback =
        env.GOOGLE_CALLBACK_URL ||
        env.GOOGLE_REDIRECT_URI ||
        origin + prefix + '/google/callback';

    if (!secret || secret.length < 32 || !clientId || !clientSecret) {
        throw new Error(
            'Configure JWT_SECRET (32+ characters), GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET'
        );
    }

    if (
        env.NODE_ENV === 'production' &&
        !origin.startsWith('https://')
    ) {
        throw new Error('Production APP_URL must use HTTPS');
    }

    const secure = origin.startsWith('https://');

    const accessSeconds = 900;
    const refreshSeconds = 604800;

    await app.register(cookie, {secret});

    await app.register(jwt, {
        secret,
        cookie: {
            cookieName: 'itc_access',
            signed: false
        },
        sign: {
            expiresIn: accessSeconds
        }
    });

    await app.register(rateLimit, {
        global: false
    });

    const google = new GoogleProvider({
        clientId,
        clientSecret,
        callback
    });

    const opts = {
        httpOnly: true,
        secure,
        sameSite: 'lax',
        path: '/'
    };

    const refreshOpts = opts;

    const legacyRefreshOpts = {
        ...opts,
        path: prefix
    };

    const stateOpts = {
        ...opts,
        path: prefix + '/google/callback',
        signed: true
    };

    const service = () => new AuthService(
        app.orm.em,
        refreshSeconds,
        development && env.NODE_ENV !== 'production'
            ? env.ADMIN_EMAIL
            : undefined
    );

    function setSession(reply, result) {
        const identity = result.identity;

        const access = app.jwt.sign({
            ver: 2,
            sub: identity.id,
            sid: result.session.id,
            name: identity.name,
            email: identity.email,
            roles: identity.roles,
            permissions: identity.permissions
        });

        reply.header('Cache-Control', 'no-store');

        reply.setCookie('itc_access', access, {
            ...opts,
            maxAge: accessSeconds
        });

        reply.clearCookie(
            'itc_refresh',
            legacyRefreshOpts
        );

        reply.setCookie('itc_refresh', result.refresh, {
            ...refreshOpts,
            maxAge: refreshSeconds
        });
    }

    function clear(reply) {
        reply.clearCookie('itc_access', opts);
        reply.clearCookie('itc_refresh', refreshOpts);
        reply.clearCookie('itc_refresh', legacyRefreshOpts);
    }

    function sameOrigin(request) {
        if (request.headers.origin !== origin) {
            throw new AuthError(403, 'Invalid origin');
        }
    }

    app.decorateRequest('identity', null);

    // Stateless authentication.
    // No database queries.
    app.decorate('authenticate', async request => {
        if (request.identity) return;

        await request.jwtVerify({
            onlyCookie: true
        });

        const claims = request.user;

        if (
            claims.ver !== 2 ||
            claims.sub == null ||
            claims.sid == null ||
            typeof claims.name !== 'string' ||
            typeof claims.email !== 'string' ||
            !Array.isArray(claims.roles) ||
            !claims.roles.every(role => typeof role === 'string') ||
            !Array.isArray(claims.permissions) ||
            !claims.permissions.every(
                permission => typeof permission === 'string'
            )
        ) {
            throw new AuthError(401, 'Invalid access token');
        }

        request.identity = {
            id: claims.sub,
            name: claims.name,
            email: claims.email,
            roles: claims.roles,
            permissions: claims.permissions
        };
    });

    // Resolve identity for React SSR.
    // Database access only when refreshing an access token.
    app.decorate('resolvePageIdentity', async (request, reply) => {
        reply.header('Cache-Control', 'private, no-store');

        try {
            await app.authenticate(request);
        } catch (error) {
            if (
                error.statusCode !== 401 &&
                error.statusCode !== 403
            ) {
                throw error;
            }

            if (
                error.statusCode === 403 ||
                !request.cookies.itc_refresh
            ) {
                return null;
            }

            // Do not rotate sessions on cross-site document requests.
            if (request.headers['sec-fetch-site'] === 'cross-site') {
                return null;
            }

            try {
                const result = await service().rotate(
                    request.cookies.itc_refresh
                );

                setSession(reply, result);

                request.identity = result.identity;
            } catch (error) {
                if (
                    error.statusCode === 401 ||
                    error.statusCode === 403
                ) {
                    return null;
                }

                throw error;
            }
        }

        return request.identity;
    });

    // Stateless authorization.
    // Permissions are extracted from the verified JWT.
    app.decorate('requirePermission', permission => {
        return async request => {
            await app.authenticate(request);

            if (!request.identity.permissions.includes(permission)) {
                throw new AuthError(403, 'Permission denied');
            }
        };
    });

    const limited = {
        config: {
            rateLimit: {
                max: 30,
                timeWindow: '1 minute'
            }
        }
    };

    // Initiate Google OAuth.
    app.get(prefix + '/google', limited, async (request, reply) => {
        const state = token();
        const verifier = token();

        reply.header('Cache-Control', 'no-store');

        reply.setCookie(
            'itc_oauth',
            JSON.stringify({
                state,
                verifier,
                next: safeNext(request.query.next)
            }),
            {
                ...stateOpts,
                maxAge: 600
            }
        );

        return reply.redirect(
            google.authorizationUrl(state, verifier)
        );
    });

    // Complete Google OAuth and issue application tokens.
    app.get(
        prefix + '/google/callback',
        limited,
        async (request, reply) => {
            reply.header('Cache-Control', 'no-store');

            reply.clearCookie('itc_oauth', stateOpts);

            try {
                const signed = request.unsignCookie(
                    request.cookies.itc_oauth || ''
                );

                if (!signed.valid) {
                    throw new Error('Invalid state cookie');
                }

                const data = JSON.parse(signed.value);

                if (
                    !request.query.code ||
                    request.query.state !== data.state
                ) {
                    throw new Error('Invalid OAuth state');
                }

                const profile = await google.profile(
                    request.query.code,
                    data.verifier
                );

                const result = await service().login(profile);

                setSession(reply, result);

                return reply.redirect(safeNext(data.next));
            } catch (error) {
                request.log.warn(
                    {
                        errorType: error.name,
                        statusCode: error.statusCode
                    },
                    'Google authentication failed'
                );

                return reply.redirect('/login?error=google');
            }
        }
    );

    // Return identity directly from the verified JWT.
    app.get(
        prefix + '/me',
        {
            preHandler: app.authenticate
        },
        async (request, reply) => {
            reply.header('Cache-Control', 'no-store');

            return request.identity;
        }
    );

    // Stateful refresh.
    // Validates the session and retrieves fresh permissions.
    app.post(prefix + '/refresh', limited, async (request, reply) => {
        sameOrigin(request);

        reply.header('Cache-Control', 'no-store');

        const result = await service().rotate(
            request.cookies.itc_refresh
        );

        setSession(reply, result);

        return {ok: true};
    });

    // Revoke the refresh session and clear browser cookies.
    app.post(prefix + '/logout', limited, async (request, reply) => {
        sameOrigin(request);

        reply.header('Cache-Control', 'no-store');

        await service().revoke(request.cookies.itc_refresh);

        clear(reply);

        return {ok: true};
    });
}

export default fp(authPlugin, {
    name: 'auth',
    dependencies: ['database']
});