import {token, hash} from '../../infrastructure/auth/tokens.js';
import {User} from '../../domain/identity/entities/user.js';
import {OAuthAccount} from '../../domain/identity/entities/oauth-account.js';
import {UserRole} from '../../domain/identity/entities/user-role.js';
import {Role} from '../../domain/identity/entities/role.js';
import {Session} from '../../domain/identity/entities/session.js';
import {Email} from '../../domain/identity/value-objects/email.js';
import {RoleType} from '../../domain/identity/enums/role-type.js';
import {IdentityRepository} from '../../infrastructure/persistence/repositories/identity-repository.js';

export class AuthError extends Error {
    constructor(statusCode, message) {
        super(message);
        this.statusCode = statusCode;
    }
}

export class AuthService {
    constructor(em, refreshSeconds, adminEmail) {
        this.em = em;
        this.refreshSeconds = refreshSeconds;
        this.adminEmail = adminEmail?.trim().toLowerCase();
    }

    async issue(tx, user) {
        const refresh = token();

        const session = new Session({
            user,
            tokenHash: hash(refresh),
            expiresAt: new Date(
                Date.now() + this.refreshSeconds * 1000
            )
        });

        tx.persist(session);
        await tx.flush();

        const identity = await this.profile(user, tx);

        return {
            user,
            session,
            refresh,
            identity
        };
    }

    async login(profile) {
        if (profile.email_verified !== true || !profile.sub) {
            throw new AuthError(
                403,
                'Verified Google account required'
            );
        }

        const email = new Email(profile.email).value;

        return this.em.transactional(async tx => {
            const account = await tx.findOne(
                OAuthAccount,
                {
                    provider: 1,
                    subject: profile.sub
                },
                {
                    populate: ['user']
                }
            );

            let user = account?.user;

            if (!user) {
                if (await tx.findOne(User, {email})) {
                    throw new AuthError(
                        409,
                        'Account linking requires administrator review'
                    );
                }

                user = new User({
                    email,
                    name: String(profile.name || email).slice(0, 150)
                });

                const role = await tx.findOneOrFail(
                    Role,
                    RoleType.CUSTOMER
                );

                tx.persist([
                    user,
                    new OAuthAccount({
                        user,
                        subject: profile.sub
                    }),
                    new UserRole({
                        user,
                        role
                    })
                ]);
            }

            if (!user.isActive) {
                throw new AuthError(
                    403,
                    'Account unavailable'
                );
            }

            if (
                this.adminEmail &&
                email === this.adminEmail &&
                user.email === email
            ) {
                const role = await tx.findOneOrFail(
                    Role,
                    RoleType.ADMIN
                );

                const assignment = await tx.findOne(
                    UserRole,
                    {
                        user: user.id,
                        role: role.id
                    }
                );

                if (!assignment) {
                    tx.persist(new UserRole({user, role}));
                }
            }

            return this.issue(tx, user);
        });
    }

    async rotate(refresh) {
        if (!refresh) {
            throw new AuthError(401, 'Sign in required');
        }

        return this.em.transactional(async tx => {
            const repo = new IdentityRepository(tx);

            const session = await repo.lockSession(
                hash(refresh)
            );

            if (!session?.isActive()) {
                throw new AuthError(401, 'Session expired');
            }

            const user = await tx.findOneOrFail(
                User,
                session.user.id
            );

            if (!user.isActive) {
                throw new AuthError(403, 'Account unavailable');
            }

            session.revoke();

            return this.issue(tx, user);
        });
    }

    async revoke(refresh) {
        if (!refresh) return;

        await this.em.transactional(async tx => {
            const repo = new IdentityRepository(tx);

            const session = await repo.lockSession(
                hash(refresh)
            );

            if (session) {
                session.revoke();
            }
        });
    }

    async profile(user, em = this.em) {
        const repo = new IdentityRepository(em);

        return {
            id: user.id,
            name: user.name,
            email: user.email,
            roles: await repo.rolesFor(user.id),
            permissions: await repo.permissionsFor(user.id)
        };
    }
}