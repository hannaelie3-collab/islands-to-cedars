# Islands to Cedars — v0.9.0: operational accounting

## Install

Merge this incremental patch **over v0.8.1** (v0.8.0 and v0.8.1 payment patches must already be applied). The five unused-code cleanup corrections are included. No new dependencies, environment variables, or database migrations. Existing records are preserved. Back up the development database before applying any release.

```bash
cd ~/Projects/work/islands-to-cedars
unzip -o ~/Downloads/islands-to-cedars-v0.9.0-patch.zip -d .
npm pkg get version
npm ci
npm run test:unit
npm test
npm run dev
```

Expected package version: `0.9.0`. `npm test` also runs the production client and SSR builds. The project requires Node 26.15+ (existing requirement). Do not deploy until local tests and acceptance checks pass.

## CMS

`/admin/accounting` is available to administrators and accountants (existing `payment.manage` permission plus explicit server-side role check). No identity migration or new permission grants. Payment verification/refund authorization is unchanged: administrator only. Other staff and customers cannot see accounting.

- **Reports:** daily, week-to-date (Monday start), month-to-date and custom ranges of at most 367 days. USD, Beirut business dates. Verified receipts, refunds paid, expenses, corrections, earned sales excluding VAT, VAT on earned sales, estimated operating result, revenue by source, daily activity, current outstanding/pending/refund balances, unearned receipts, reconciliation warnings. Transaction CSV export with audit identifiers and formula-injection escaping. CSV amounts are integer USD cents, with direction indicated by transaction type.
- **Expenses & audit:** record paid expenses with category, USD amount, payment date, method, voucher/reference and description. Built-in ingredients, inventory purchases, transport, equipment, marketing, utilities and other categories; custom categories can be added. Append-only full reversals for corrections, with actor and timestamp. No edit/delete route. Duplicate submission identifier protection. A new corrected entry is required after reversing an erroneous entry.
- **Staff compensation:** completed chef/cleaner assignments from existing workforce records; manually record actual payments linked to assignment and booking. One active full compensation record per assignment. Reversal in expense ledger permits a replacement. Amounts are not calculated using unconfirmed profile rates and no bank/Whish transfer is performed. No payroll installment processing.

## Financial definitions and implementation decisions

- Monetary input and calculations use integer USD cents. Revenue and cash collection are separate; a verified deposit is not earned revenue until service completion. Pending/rejected payments are not included in cash receipts. Verified refunds reduce net receipts. Existing payment records are the source of truth (no duplicated payment ledger).
- Earned gross sales: delivered orders and fully completed booking billing periods. VAT is excluded from earned revenue, allocated across booking periods using exact cumulative cent rounding. A new `deliveredAt` or `itemCompletedAt` timestamp is stored by the existing completion endpoints. Recognition uses those recorded timestamps; payments use the existing `decidedAt` verification timestamp, which can differ from actual bank receipt date.
- Net recorded cash movement = verified receipts − recorded refunds − net paid expenses. Expense reversals are bookkeeping corrections, not actual cash transfers. Estimated operating result = earned revenue excluding VAT − net paid expenses. It is an operational estimate (mixed recognition/paid-expense basis), not accrual profit, inventory/COGS valuation, a bank balance or a statutory tax filing. No double-entry general ledger or bank reconciliation is implemented.
- Outstanding contractual balances, currently due, pending verification, refunds owed and known unearned receipts are **current** snapshots regardless of the selected report period. They are not historic balance sheets. Unaccepted quotations are not receivables.
- Old delivered/completed records without reliable timestamps are flagged rather than backdated. Invalid legacy allocation or missing VAT information also triggers warnings. Cancelled partially served bookings are flagged and excluded from earned revenue pending manual reconciliation. Historical earned revenue reports can therefore change after cancellation; do not use these as closed accounting periods. No historical backfill or financial adjustments to real records are performed by the patch.
- Expenses and custom categories are stored using existing `commerce_records` JSON persistence (`accounting-entry`, `expense-category`). Accounting writes and financial report snapshots reuse the existing transactional booking-role lock. This preserves schema compatibility but uses unpaginated reads and a coarse lock; measure scalability and concurrent behavior before production. Append-only is enforced by application routes, not a tamper-proof database audit mechanism.

## Demo data (development database ONLY)

If you already seeded v0.8 demo payments, use the same test customer email. Otherwise first run the v0.8 seeder after configuring development payment settings. Do not run either seed on live customer data.

```bash
node --env-file=.env scripts/seed-accounting.js --demo --email YOUR_TEST_EMAIL
```

Creates four fictitious paid expenses. It also enriches only the earlier explicitly labelled v0.8 recurring/cash demo records with recognition timestamps, if missing. Idempotent per demo account. Demo records are included in report totals; never use a database containing demo records for real accounts. For staff compensation, assign a test chef/cleaner to a test booking, complete the service, and record a sample payment manually. No real money moves.

## Acceptance checklist

1. Admin/accountant can open Accounting; customer, chef, cleaner, booking manager and store manager cannot. Accountant still cannot verify customer payments or issue refunds.
2. Select today, week, month and custom dates; export CSV; verify date/time zone and exact cents against sample data. Check current balances remain unchanged as reporting range changes.
3. Record a $42 ingredient expense, confirm it appears in the ledger, category totals and net expense totals. Reverse with a reason, then verify original + reversal both remain. Refresh browser to confirm persistence.
4. Create a custom category and a sample expense. Reject invalid amount, invalid date, and duplicate category. Test repeated request ID and reversal.
5. Complete a test assigned chef/cleaner job; record a sample actual payment. It appears as staff compensation and as an expense exactly once. Reverse and record corrected amount if necessary.
6. Verify a reservation deposit: receipts and unearned receipts increase, earned revenue does not. Complete a billing period; earned sales appear. Verify final payment; outstanding decreases without duplicating revenue. Test refund.
7. Deliver a test order: earned sales and VAT appear even before cash verification. After verification, receipts increase; earned revenue does not increase again.
8. Review reconciliation warnings and browser console. Confirm responsive layout and role restrictions. Do not enter real transfers or use real payment evidence in demo tests.

## Verification

Container: Node 22.16; all 71 native unit tests passed (46 previous + 25 new); 150 JS/JSX sources parsed without syntax diagnostics using TypeScript's parser. Five new Fastify integration scenarios are included, plus timestamp assertions in the previous payment tests. Full dependency-based integration suite, Vite builds, browser/UI acceptance and MariaDB concurrency were not executable in this environment and must be run locally under the project's Node version. No assertion of production readiness.

## Production decisions still needed

Confirm VAT/fiscal reporting rules with the business accountant, how to recognize revenue after partial cancellations, recurring deposit allocation and exact compensation terms. Formal accounting (double entry, inventory valuation, statutory VAT filing, bank reconciliation, period closing) and automated payment gateways remain outside this operational release. Move to v1.0 production hardening only after acceptance testing and resolution of relevant business/legal rules.
