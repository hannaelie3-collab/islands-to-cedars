# Islands to Cedars 0.8.0 - Payments and commercial operations

**Development release candidate; not approved for production or real money yet.**
This is a merge patch against the supplied v0.7.3 archive (the archive's package manifest was still 0.7.2). No file deletions, no dependency changes, no `.env`, database dump, or uploads included. Version manifests are 0.8.0.

## Install and test

Back up the database before any financial upgrade. Work on a development database, not live customer data. From the repository root, with a clean Git status:

```bash
unzip -o ~/Downloads/islands-to-cedars-v0.8.0-patch.zip -d .
npm ci
npm run test:unit
npm test
npm run dev
```

Use the existing Node >=26.15.0 <27 and existing `.env`. `npm test` builds client and SSR and runs Vitest. There is no new schema migration: this release reuses the existing `commerce_records` JSON table and serializes commerce, workforce and payment writes using the existing booking-role lock. If your earlier migrations are pending, run `node --env-file=.env scripts/migrate.js list` and use your normal migration workflow. Do not reseed identity/catalog or erase existing orders just to install this patch.

Open `/admin/settings` as administrator. Set the actual public/Whish number, fixed USD delivery fee, confirmed VAT rate and whether VAT applies to delivery. Checkout and new quotations deliberately refuse to proceed without explicit settings. The supplied source did not contain a real business contact number; the Contact page and payments now read the same setting. The shop totals are computed server-side, with promotion before VAT; subtotal, fees, tax, discount and total are snapshotted. Booking quotations use the configured VAT rate on the service subtotal. Confirm these tax assumptions before real billing.

## Demo data (optional)

Sign in with the test Google account first. In a disposable development database only:

```bash
node --env-file=.env scripts/seed-payments.js --demo --email YOUR_TEST_EMAIL
```

If commercial settings do not exist and you want placeholder settings, append `--configure-demo`. That creates a **fake** Whish number, illustrative $5 delivery and 11% VAT solely for testing. Do not transfer anything to the placeholder number. The script creates a pending deposit with a dummy image, recurring service balance, refundable cancellation, and delivered cash order. It does not change stock or existing financial records. It refuses production NODE_ENV and skips repeated seeding for the same account. Demo records are labelled and tagged; do not seed into a live database. Use a disposable database rather than deleting financial history to clean them up.

## Manual acceptance checklist

1. Admin settings: save and reload settings; Contact page reads the same number. Create a fixed or percentage shopping promotion, apply it in checkout, verify the total and usage limit. Change a price after preview and confirm checkout refuses stale totals.
2. New reservation: manager quotes before VAT, including 30% server-calculated deposit; customer accepts; uploads JPEG/PNG and enters Whish reference. Try signing in with another customer and opening its invoice/evidence; deny. Accountant can see payment records but cannot verify or refund. Administrator confirms actual receipt of funds and verifies; booking becomes Confirmed and receipt appears. Re-verification must fail. Try full upfront option on another booking.
3. Service completion: manager marks each elapsed occurrence complete. Single event balance becomes payable only when completed; for recurring work the completed biweekly period becomes collectible when its period closes (or when all services finish). Customer can submit remaining due. CMS lists due, pending and refund amounts. No automated reminders or transfers.
4. Confirmed unstarted booking: customer requests new dates, manager approves; deposit is retained and old staff assignments removed, requiring reassignment. Cancel a different unstarted booking, verify the refund owed, and have an admin record the refund only after actually sending it outside the system. Try duplicate reference and excessive refund; deny. Admin cancellation after partial completion refunds all verified payments (company cancellation rule). Customer cancellation after some services were performed is blocked for reconciliation until the owner specifies the partial-service policy.
5. Shopping: place a new cash order; move through Confirmed, Preparing, Out for delivery, Delivered. Cash can be recorded by staff only after delivery; admin verifies before Completed. Repeat with Whish. Customers can cancel pre-dispatch; reserved stock returns. No post-dispatch cancellation/return workflow. Confirm statutory obligations separately before launch.
6. Download invoice, verified receipt and refund confirmation. These are printable HTML attachments, not fiscal-certified tax invoices or PDFs. Price and initial invoice details are snapshotted, while current balances are shown in the account/CMS. Rescheduling changes operational schedule rather than original invoice.
7. On real MariaDB, test concurrent duplicate Whish references, two admins verifying the same payment, concurrent promotion usage limits, concurrent checkout/cancellation and rollback. The mock integration tests do not validate database locking or transaction isolation.

## Scope and decisions

- USD integer cents; 30% deposit rounded to cents (minimum one cent for positive quotation). No automatic deposit expiration because none was specified. Full upfront payment is allowed. No change to an accepted quotation's financial total.
- Recurring deposit assumed to be 30% of the entire accepted agreement and credited against earliest earned amounts. Billing periods are anchored to first scheduled date, every 14 days. Manager must allocate the VAT-inclusive quote across periods; no invented equal pricing in real quotations. Period must be fully completed before billing; final completed service accelerates the last balance. Owner must confirm these assumptions before launch.
- Rescheduling is supported for unstarted confirmed reservations when the period membership and number remain unchanged; moving occurrences across billing groups requires manual agreement review. Customer cancellation after some service completion requires reconciliation. Pending submissions must be verified or rejected before cancellation so actual transfers are not lost.
- Manual Whish only: customer supplies JPEG/PNG evidence up to 500 KB and reference; evidence is stored in private DB records, never public uploads. Store staff records collected cash, administrator alone verifies or rejects; refund records represent externally completed refunds, not money movement. Existing `payment.manage` still allows accountants to view payment history. JWT revocation/role change remains subject to existing access-token lifetime.
- Promotions currently apply to shop orders only. No reservation promotional-code workflow was explicitly specified. Usage limits are enforced within the commerce write transaction; cancelled orders release their promotion use.
- Existing records created before 0.8 without pricing/billing snapshots are preserved and cannot be blindly converted into payment requests. Old offered booking quotes can be reissued; accepted legacy bookings and old orders need explicit financial reconciliation rather than assumed payment state. This release does not provide a legacy reconciliation UI.
- Append-only financial entries for payments/refunds; a pending payment can transition once to verified/rejected. No deletion route. Accounting/expenses/staff compensation/reports remain v0.9. Automated payment gateway and online cards require real merchant credentials. Fiscal invoice numbering, registered business details, statutory VAT treatment, document retention, and consumer rules need owner/accountant/legal confirmation.

## Verification in the build environment

- Native unit tests: 41 passed (25 original, 16 new).
- JavaScript and JSX source parse: 143 files, no syntax errors (TypeScript parser).
- Added four Fastify injection scenarios covering customer ownership, administrator verification, receipt privacy, full deposit, duplicate references, refund limits, cash delivery, trusted pricing, stale totals and stock restoration. These are **not executed** here.
- Full npm install/build/Vitest/MariaDB and browser checks not executed: container has Node 22.16.0, archive requires Node >=26.15.0 <27, and required packages are not cached. Do not tag or deploy until the local test and acceptance checks pass.
