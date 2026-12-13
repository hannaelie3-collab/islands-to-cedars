# 0.5 implementation candidate (not fully verified)

Catalog records use a single typed table with application-validated parent and ingredient references. Deletion hides records. Products and culinary records use existing store.manage and catalog.manage permissions respectively. Seed data is illustrative and products are marked made-to-order; review before publishing. Existing booking, checkout and messaging remain preview/session functionality. Notifications popover uses existing session activity, not a new persisted notification service. Database constraints for catalog relationships and concurrent mutation behavior have not been verified. Existing migration snapshot was not regenerated because ORM dependencies were unavailable.

Run on a supported Node version with dependencies and configured MariaDB:

- npm ci
- node --env-file=.env scripts/migrate.js up
- node --env-file=.env scripts/seed-identity.js
- node --env-file=.env scripts/seed-catalog.js
- npm run test:unit
- npm test

Verified in this environment: original 15 unit tests and 3 new catalog unit tests pass; server/script/test JS syntax checks pass. Offline npm ci failed (uncached dependencies); online attempt timed out. Build and full test command fail because Vite is not installed. No database, browser, SSR or HTTP integration execution verified. The added HTTP integration test uses a fake repository, not MariaDB. This archive is a candidate, not a production-certified release.
