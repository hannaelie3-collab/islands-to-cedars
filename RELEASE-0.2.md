# Release 0.2 — Identity persistence foundation

Apply over the committed 0.1 repository. Client, SSR, Swagger and HTTP routes are unchanged. No credentials included. Existing local .env stays in place.

## Run in order

```bash
node --test tests/unit/identity.node.js
node --env-file=.env scripts/migrate.js create
node --env-file=.env scripts/migrate.js list
node --env-file=.env scripts/migrate.js up
node --env-file=.env scripts/seed-identity.js
npm run dev
```

Inspect the generated migration before applying. Commit the generated migration. The seeder is additive and repeatable sequentially; it does not remove custom grants. Do not run concurrently. No admin user is created. Do not use schema update or manually create tables.

## Boundaries

Identity includes User, Role, Permission, UserRole, RolePermission, OAuthAccount and Session. Stable numeric lookup IDs and UUIDs for transactional entities. Domain classes do not import ORM or Fastify. Association writes will be coordinated by application services in 0.3; no public write endpoints exist yet. Role assignments store the assigning user and timestamp, not a full historical audit log. Sessions store hashes only; generation, rotation, revocation on suspension and OAuth verification are deferred. Permission checks are not resource ownership checks; those must be added at the use-case boundary. No automatic role escalation or email-based account linking is implemented.

Existing frontend uses simulated auth and is not production-ready. No real authentication, admin bootstrap, booking or payment workflows in this release. No migration was generated in the build environment because MariaDB and dependencies were unavailable. Existing SSR tests require database configuration and have a stale OpenAPI path assertion; the assertion is updated, but full tests require your local Node version and database. Use a separate test database before writing database integration tests. Existing npm audit findings remain open.
