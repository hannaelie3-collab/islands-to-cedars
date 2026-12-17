# v0.8.1 - Payment release closeout

Incremental update for the v0.8.0 merge patch. Do not install directly on 0.7.3.
This is a development release candidate. No new dependencies, database schema changes, file deletions, credentials, or seed data changes. Existing v0.8.0 financial records remain intact. Existing issued quotations with valid billing plans are compatible without rewriting database records; the server computes their revision on read.

## Changes

- Checkout preview binds the exact product IDs, descriptions, quantities, unit prices, discount, VAT and delivery breakdown. A stale cart or price preview is rejected even if its grand total is unchanged. The browser refreshes pricing after failure; customer must submit again.
- Quotation accept/reject binds the exact offer displayed to the customer. The quote revision covers price, notes, tax, billing allocation and a unique identifier for newly issued offers. A stale decision returns HTTP 409. The account page reloads after a decision or failure. An old tab opened before this patch needs a reload.
- Legacy accepted quotations without billing plans no longer appear as collectible receivables or accept cancellation without explicit reconciliation. The previous limitation on legacy records remains: no automatic conversion.
- Owner-side payment submission, cancellation, and rescheduling now require their corresponding own-order/own-booking permissions. Admin and staff permissions remain distinct; administrator-only verification/refunds are unchanged.
- Booking service completion updates corresponding staff assignment status and completion timestamp. Existing historical assignments are not rewritten.
- Booking management can decline a pending reschedule with a reason and notify the customer; the original dates and verified deposit remain unchanged. Cross-period rescheduling still requires reviewed agreement.
- Staff orders and bookings display readable service/product details instead of raw JSON, with customer/reference search and status filtering. Financial detail requests are deferred until records are expanded. CMS payment queue defaults to Pending with search and filters for all statuses.
- Fixed customer booking label and invalidation of financial detail after quotation changes.

## Merge and verify

From the existing 0.8.0 project directory, back up or commit your known-good changes, then:

```bash
unzip -o ~/Downloads/islands-to-cedars-v0.8.1-patch.zip -d .
npm pkg get version
npm ci
npm run test:unit
npm test
npm run dev
```

Expected version: 0.8.1. Expected native tests: 46 (41 existing, five added). The full Vitest suite has four additional Fastify injection scenarios beyond 0.8.0; run it in your normal Node environment. The `npm test` script already builds client and SSR. No new migration or seed is required; use an existing development database. Reload previously open browser tabs.

## Manual acceptance additions

- Open a quotation as the customer in one browser, issue a new quotation as manager in another (same total, changed notes). The old customer acceptance must fail and reload the new offer. Accept the new quotation and continue deposit verification.
- Preview a shopping cart, change a product/price or pricing configuration in a second tab, then attempt to submit the stale preview. Checkout must reject any changed breakdown even if the same grand total remains; no stock reservation or order creation on rejection.
- Submit a reschedule request. Manager declines with reason; confirm the original service dates and deposit are unchanged and customer receives notification. Submit another request and approve normally.
- Complete an elapsed service and verify the relevant staff member's assigned job is now Completed. Attempt completion again; reject.
- CMS payment page: verify status filter, search, pending review count, document downloads, and no financial-detail requests until a row is expanded. Recheck the existing 0.8.0 acceptance checklist, including customer ownership, admin verification and stock restoration.

## Verification performed here

46 native unit tests passed under Node 22.16.0. All 143 JS/JSX source files parsed without syntax errors using the TypeScript parser. Four new integration scenarios were added (eight payment integration scenarios in total); not executed here because the required Node >=26.15 and project dependencies are unavailable. Browser, builds, and actual MariaDB concurrency have not been tested for this patch. Previous local passing results for 0.8.0 do not certify 0.8.1.

## Release boundary

No new fiscal or recurring-billing business rules are invented. Owner/accountant still need to confirm the recurring deposit base, 14-day period anchor, partial-service cancellation reconciliation, tax treatment and legal invoice format. Manual Whish and cash only; actual card/Whish gateway credentials are not available. No production certification. Accounting and financial reporting remain v0.9. See RELEASE-0.8.0.md for the complete feature set and remaining limitations. After local automated and manual acceptance, this is a candidate for closing the v0.8 development milestone.
