# Islands to Cedars - 1.0.0-alpha.1

## Status
This is the first **v1.0 release candidate development milestone**, not the final production release. Base: v0.9.0, including the v0.8.1 cleanup. No new npm dependencies, no schema changes, and no changes to your local `.env`. The patch overwrites `.env.example` only. Keep real payments disabled until the gateway, accounting reconciliation, security and deployment acceptance gates are completed.

## Install and verify (Ubuntu)

```bash
cd ~/Projects/work/islands-to-cedars
unzip -o ~/Downloads/islands-to-cedars-v1.0.0-alpha.1-patch.zip -d .
npm pkg get version
npm ci
npm run test:unit
PAYMENT_GATEWAY=disabled npm test
npm run dev
```

Run tests on a development/test database. `npm test` already performs both production bundle builds. The supplied native test suite is verified with Node 22.16; the repository requires Node 26.15+, and full Vitest/Fastify/MariaDB/browser verification must be performed in the target environment. Integration tests use injected provider/ORM fixtures except where existing application tests exercise the real application. Never use production database credentials for these tests.

## Changes

- `server/domain/gateway.js`: validated server-side amounts, state transitions, callback binding, refund limits.
- `server/infrastructure/payments/providers.js`: disabled-by-default provider selection, dev-only mock and sandbox modes.
- `server/infrastructure/payments/montypay.js`: hosted Checkout session, signature helpers, constant-time callback check, server status lookup, full refund request, HTTPS redirect allowlist and timeouts.
- `server/routes/gateway.js`: checkout attempt reservation, owner authorization, CMS enablement, signed callbacks, mock simulation, sandbox refund and reconciliation endpoints. No card data is collected or stored.
- Existing payment summaries, receipts, booking confirmations and accounting consume verified gateway records. Gateway pending attempts share the same locked balance as manual payments. Manual verification of gateway attempts is forbidden. Manual Whish refunds cannot refund online receipts.
- Fix accountant SSR authorization for `/admin/accounting`; normal request logs omit query strings and sensitive headers/body.

## Test mode: mock (no credentials)

Only on a disposable demo database. Add these lines to your local `.env` (do not replace the existing file):

```dotenv
PAYMENT_GATEWAY=mock
PAYMENT_TEST_DATABASE_ACK=yes
```

Restart `npm run dev`. Log in as administrator; `/admin/settings` -> Online gateway -> Enable test checkout. In a customer account, open a quoted and accepted reservation (awaiting deposit) or a delivered shopping order. The online test panel supports due amount/full amount when applicable, simulate settlement or decline, and receipt download. In the CMS, cancel the confirmed but unstarted test reservation and simulate a full refund as administrator. Review accounting. These are explicitly TEST records and will affect test reporting. Disable the method in CMS and remove the two lines (or set `PAYMENT_GATEWAY=disabled`) afterwards. Keep the demo database separate. The application refuses to start with test gateway mode outside development or with flagged test payment records in a `NODE_ENV=production` database.

## MontyPay sandbox (not yet merchant-tested)

Obtain the merchant's sandbox keys, Checkout and hosted redirect origins from the account manager. Confirm Checkout is enabled, the exact digest mode, USD, card/Whish methods, single-step purchase, no cascading, and callback behavior. The API uses the hosted page, not direct card handling. `APP_URL` must be a reachable HTTPS origin (not localhost HTTP) and configured consistently with Google OAuth and reverse proxy. Configure the sandbox callback in the provider dashboard to:

`https://YOUR-STAGING-DOMAIN/api/v1/payment-webhooks/montypay`

```dotenv
PAYMENT_GATEWAY=montypay-sandbox
PAYMENT_TEST_DATABASE_ACK=yes
MONTYPAY_CHECKOUT_ORIGIN=https://MERCHANT-PROVIDED-SANDBOX-API
MONTYPAY_REDIRECT_ORIGIN=https://MERCHANT-PROVIDED-HOSTED-ORIGIN
MONTYPAY_MERCHANT_KEY=YOUR_SANDBOX_KEY
MONTYPAY_PASSWORD=YOUR_SANDBOX_PASSWORD
MONTYPAY_DIGEST=md5
```

Do not use live credentials. The adapter trusts only a configured HTTPS origin, uses no automatic provider request retries, and validates exact USD amount and order ID from signed form callbacks. The documented callback hash omits status fields, so settlement requires an authenticated status lookup by our order ID and the matching signed provider payment ID. Browser success/cancel redirects cannot verify payment. A duplicate callback does not create an additional receipt. Provider disputes, partial refunds, reversals or ambiguous state need manual reconciliation and are not automatically treated as new receipts. This alpha assumes no cascading and one purchase per unique attempt. For production require a verified transaction-history contract and test partial refunds/chargebacks. If the initial external request times out, the pending record is retained to prevent a second charge. Where a signed callback has supplied the provider ID, the administrator can reconcile from `/admin/payments`. If no signed callback has arrived, ask the provider to resend it or reconcile in the merchant dashboard; do not delete the payment row or create a second charge. No automatic polling job or unresolved-attempt release mechanism yet.

For sandbox refunds on cancelled bookings, the administrator requests the full original amount. The request is recorded before contacting the provider and is never automatically repeated. `accepted` is not a refund receipt: the provider status must indicate the payment is fully refunded. Retry/rejected/partial/chargeback reconciliation requires operator review; production support for these cases is still outstanding. Merchant credentials remain server-only and never go in chat, Git or frontend code.

Provider references checked during implementation:
- https://docs.montypay.com/docs/guides/checkout/checkout_overview/
- https://docs.montypay.com/docs/requests/hash_signature/
- https://docs.montypay.com/docs/guides/checkout/callbacks/
- https://docs.montypay.com/docs/requests/checkout/get-trans-status-by-order-id/
- https://docs.montypay.com/docs/requests/checkout/refund/

## Manual acceptance

1. Confirm manual Whish and cash continue to work with gateway disabled. No online option appears. Check accountant can directly refresh `/admin/accounting`.
2. Enable mock as admin; accountant cannot change the setting. Verify unrelated customers cannot open or simulate an attempt.
3. Start a 30% deposit; verify pending blocks cancellation and a second manual/online charge. Simulate decline; create a new attempt. Simulate success; booking confirms, receipt is available and accounting records one test receipt. Repeat the callback and confirm no extra receipt.
4. Verify full upfront booking and delivered shopping order; online shopping remains after delivery in line with the owner's existing policy. Owner must confirm optional upfront shopping payment before adding it.
5. Cancel unstarted booking and simulate a refund. Check admin-only permission, no duplicate refund, original receipt retained, accounting net receipt zero.
6. With sandbox credentials, repeat using the actual hosted checkout with 3DS, declines, delayed and repeated callbacks. Test network timeouts and provider-side payment/refund history. Never enter actual card data into the application itself.
7. Test desktop/mobile and light/dark UI, refresh/session behavior, and build. Verify production startup refuses mock/sandbox configuration and test transactions.

## Before final 1.0.0

- Merchant selection/onboarding, live USD and method availability, sandbox validation, reconciliation of provider refunds, chargebacks, timeouts, delayed or lost callbacks, provider credentials and production activation. This alpha cannot accept real payments.
- Validate owner rules for recurring deposit allocation, partial-service cancellation, VAT registration/rates and tax invoices. Existing reservation/accounting assumptions remain unchanged.
- Run full integration and real MariaDB concurrency tests (particularly checkout, verification, refunds and refresh rotation), Playwright browser workflow tests, authorization review and performance testing. Review other CMS preview/local-only functionality and replace or disable any unfinished feature before production. No comprehensive security audit, browser acceptance, deployment, backup/restore test or gateway certification has been completed here.
- Deploy isolated staging and production environments, with HTTPS reverse proxy, secrets management, restricted database privileges, monitoring, tested backups and recovery, and owner acceptance.

Recommended commit after local tests: `feat(v1.0.0-alpha.1): add test-only hosted payment gateway infrastructure and harden financial workflows`
