# Auctions with signed-in bidding

Proposed 2026-12-18. See the [project review and authentication comparison](../../research/AUCTION-REVIEW.md). The proposal below predates implementation. See [current behavior](../../HANDOFF.md) for migration 0038, routes and remaining follow-ups.

**Goal.** A seller shares a timed auction. Anyone can watch. A buyer verifies their email, bids from any device and can return to see the result. The highest valid bid wins one item. The seller gets the winner's contact details and a reserved item for follow-up. Payments are outside this feature.

## First release

Decided by the owner — one Better Auth account, customer applications for verified sellers and auctioneers, no invitation system, bids in the auction's local currency, and no payments. The remaining product choices below are proposals.

| Decision | Proposed behavior |
| --- | --- |
| Audience | Start with online profiles with an active auctioneer grant. Allow multiple auctions for different listings. Existing guest carts, orders and claims stay available without login. |
| Lot | One visible, unremoved listing with quantity exactly one, zero active holds and no other event or reservation. Accept catalog or custom items. A future release can split units from a stack. |
| Rules | Public ascending bids. Seller sets the starting price, minimum increase, start and end. Allow immediate starts and durations up to seven days. Freeze terms, item description and art at publication. |
| Money | The auctioneer chooses the local currency at creation. Store exact minor units. First bid meets or exceeds the start. Each subsequent bid meets or exceeds the previous amount plus the increment. Any higher amount within the cap is valid. No automatic bidding, reserve or buy-now. |
| Clock | A bid with under 30 seconds left restores 30 seconds, capped at five minutes beyond the advertised end. Show this rule and the latest possible end before confirmation. The final boundary is exclusive. |
| Fairness | Reject equal bids, bids by the leader, seller self-bids and withdrawals. Sellers can cancel before the first accepted bid. Afterwards only an admin can void an unresolved auction for a recorded reason. Never silently remove a bid or choose a runner-up. |
| Result | No bids releases the item. Otherwise reserve it for the winner for 24 hours from award. Show the seller the winner's verified email and allow manual follow-up. No checkout, deposit, payment integration or automatic sale. |

[Whatnot's bidding guide](https://help.whatnot.com/hc/en-us/articles/14932924544141-Bid-on-an-item-during-a-show) illustrates both fixed and extending timers. The proposed extension gives mobile bidders time to react to an outbid notice while the cap gives sellers a predictable finish. [eBay's shill bidding policy](https://www.ebay.com/help/policies/selling-policies/application-policy?id=4353) illustrates why seller bidding and manipulated prices need explicit rules. Email verification alone cannot establish that two accounts belong to different people.

**Example.** A Colombo seller starts at LKR 18,000 with a LKR 500 increment and a 20:00 finish. At 19:59:50, Alex bids LKR 18,500. The new minimum is LKR 19,000 and the end moves to 20:00:20. Sam's already-open LKR 18,500 confirmation is rejected. If Sam explicitly bids LKR 19,000 at 20:00:05, the end moves to 20:00:35. With no further bids, Sam alone wins at LKR 19,000.

## Screens and access

1. **Seller.** Add Auctions under More → Work. Use `/dashboard/auctions`, `/new` and `/[id]` beneath it. Search eligible inventory on the server across all pages. Show the item, locked currency, exact prices, local dates with time zone, latest possible close and the stock restriction in a review step. Publish once, then show Copy link, Share, status, high bid, count, anonymous history and allowed actions. Link back from the reserved inventory row.
2. **Visitor.** Add a dedicated auction section on `/[slug]`, separate from normal stock and claims. Link to `/[slug]/auction/[id]`. Show art, condition or grade, seller, rules, precise end, countdown, accepted high bid and next minimum. Include an empty state before the first bid. Extend `src/proxy.ts`, `Missing` and `not-found.tsx` for malformed IDs, cross-store links, old slugs and canonical redirects. Reuse the store preview as read-only.
3. **Bidder.** Offer “Sign in to bid” before the start. Enter email and a code on the same page. Keep the selected auction through sign-in, refresh its state and require a fresh confirmation. Provide a next-minimum shortcut and custom amount. Show exactly “Confirm LKR 19,000” and the contact-sharing terms. Never auto-submit after login or silently increase the amount.
4. **While bidding.** Show “You're leading”, “You've been outbid”, “Bid too low”, “Sign in again”, “Reconnecting” and “Bidding closed” with appropriate recovery. Preserve input on refresh. Use keyboard controls, accessible errors, live announcements for status changes only, reduced motion and a phone action bar clear of the existing cart. A timeout displays “Checking your bid” and reconciles the original attempt. Never queue offline bids.
5. **Result.** Show the final price publicly and “You won” or “You were outbid” privately. Give the winner their hold deadline, reference and optional link to the seller's existing public WhatsApp. Add `/account/bids` for private active and past bids, sign-out and account controls. `account` is already reserved in `src/lib/slug.ts`. A seller sees contact details only for their own winner. Losing bidder emails never enter seller views or exports.

## Identity and abuse controls

Follow the [shared account and verification plan](../collector-accounts/PLAN.md). Use the signed-in, verified Better Auth user ID for bids, history and awards. The owner's stable user ID cannot bid on their own store. Deny preview bids and flag suspicious patterns for human review. Recheck the auctioneer grant, owner, suspension and current bidder eligibility at each write. Neither a guest cookie nor a pending seller application grants auction management.

Use [server-verified Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) on code sends. Keep bot checks out of the bid transaction. Enforce atomic, short-lived attempt limits by user and auction, starting at one attempt per second, plus a looser network limit for shared connections. Return retry timing. Allow an admin to suspend bidding with an audit entry. Hold any affected leading bid for review before award.

## Local currency contract

- Require a currency dropdown on creation. Prefill the seller's supported local preference but require explicit confirmation. Source the supported code and minor-unit scale from a versioned allowlist based on [ISO 4217 maintained by SIX](https://www.six-group.com/en/products-services/financial-information/market-reference-data/data-standards.html). Exclude non-currencies and unsupported scales. Snapshot both on publication. The normal store's optional secondary currency, display locale and market-price sync can never change a live auction.
- Use positive PostgreSQL `bigint` minor units for start, increment, bids and award. Transmit canonical decimal strings to the server, parse digits exactly, convert using integer arithmetic, and return minor units as strings. Avoid JavaScript floating-point arithmetic and the existing USD-only `money.ts` price regex. Proposed maximum 999,999,999,999 minor units. Reject zero, excess decimals, negative values, scientific notation, out-of-range values and currency mismatches. Suppress the next bid when the increment would exceed the cap.
- LKR 18,500.00 stores as 1,850,000 at scale two. JPY 9,200 stores as 9,200 at scale zero. KWD 2.125 stores as 2,125 at scale three if supported. Test each precision including illegal fractional yen. Show the ISO code on cards, confirmation, history, notifications and seller handoff, even where a symbol is familiar. Never aggregate different currencies into one figure.
- **Keep auction awards separate from USD sales.** `request_line.quoted_price`, sale confirmation, the till, revenue reports and receipts assume USD and two decimals. Create an `auction_award` and retain the stock reservation. No synthetic USD request, exchange rate, payment method, automatic revenue or receipt. A later financial reporting project could add multi-currency accounting. This phase ends at physical handoff or release.

## Data and stock

Add schema modules under `src/db`, re-export through `schema.ts` and generate forward-only Drizzle migrations from the current journal. Store timestamps with time zone. Avoid a second copy of the high bid when an indexed read will do.

| Record | Minimum fields and invariants |
| --- | --- |
| `auction` | UUID, store and listing, public item snapshot, currency and scale, positive start and increment in minor units, start, original end, effective end, revision, result, finalized time, winning bid ID, cancellation or review metadata. Check window and extension bounds. Enforce same-store listing membership and one reservation per listing with a unique index where `reservation_released_at IS NULL`, including awarded lots waiting for handoff. Index unresolved deadlines and store history. |
| `auction_bid` | UUID, auction, per-auction sequence, nullable user FK for erasure, required on acceptance, integer minor units, accepted database time, client attempt UUID, consent time and terms version. Unique on auction plus sequence, and auction plus bidder plus attempt. Index bidder history. A composite foreign key ties a winning bid to its own auction. Amount and sequence are immutable. |
| `auction_award` | Auction ID primary key, winning sequence and user ID, currency, scale, exact amount, private reference, status, created time, handoff deadline and resolution. Match the accepted winner with foreign keys. No guest request session. Limit contact access to the owning auctioneer and duration of handoff. |
| Outcome notices | Durable record unique per auction, recipient ID, recipient role and outcome. Keep retry state and a stable delivery key. Resolve addresses privately. Send outside the transaction. |

**Publication is a reservation.** Under the store lock and then the listing lock, re-read store, ownership, state, active holds, quantity, removal and claim membership. Insert the auction in the same transaction. Reserve from publication until cancellation, a no-bid close or explicit award resolution, including the interval after the timer ends. No stock decrement occurs. An unresolved auction remains reserved across restarts and manual review.

| Path | Guard to implement |
| --- | --- |
| `listings.ts`, `storefront.ts`, `requests.ts` | Share a SQL exclusion for open claims and active auction reservations across grid, counts, direct item links, cart quotes, quick sales, stock search and add-to-request. Show a useful error for an old cart. Keep stock in inventory valuation. |
| `claim-events.ts` and the event picker | Reject auction stock on creation and claim. Reject scheduled or live claim stock on auction creation. Serialize competing publication under the same store lock. |
| Inventory, photos and bulk writes | Lock before checking. Prevent hide, remove including forced removal, quantity and identity changes for the reserved lot. Exclude it from automatic top-ups, imports and buy merges. If a sale void would restock that listing, reject the entire void with an explanation before writing it. Protect a pending winner hold from removal or quantity reduction. |
| `sales.ts`, request edits and offline replay | Enforce the reservation in `coverage` and final confirmation, including expired old requests. An award is resolved only through its authorized handoff action. Preserve idempotent retries of unrelated confirmed sales. |

## Accepting a bid

Implement one server-only transaction in `src/lib/auctions.ts`. A thin server action takes the store slug, auction ID, exact amount, currency code for mismatch detection, attempt UUID and accepted terms version. Validate with Zod and the local currency contract. Derive the authoritative currency and scale from the locked auction.

1. Authenticate the bidder, validate input and resolve the store. Use a consistent lock order across all paths. Lock the store for share on bids, then the auction [for update](https://www.postgresql.org/docs/18/explicit-locking.html#LOCKING-ROWS). Use an exclusive store write lock for publication, cancellation and finalization. Lock any needed request before listings, with listings in ID order. A worker must not take the auction lock first.
2. Look up the bidder's attempt under the lock. An accepted retry returns its original receipt plus the current state even if the auction has since closed. Reject reuse with a different amount. The UI uses a new UUID only for a new deliberate confirmation. Check this before throttling repeats.
3. Recheck bidder eligibility, owner, suspension, store, reservation, status, terms and limits. Read the latest accepted bid by sequence. Compute the minimum on the server. Reject a stale amount with the new minimum. A higher custom bid remains valid at its explicitly confirmed amount if it still qualifies.
4. **After lock waits**, sample PostgreSQL `clock_timestamp()` once at the acceptance decision. Require `starts_at <= accepted_at < ends_at`. Use the identical instant for the bid and extension calculation. [PostgreSQL defines now() at transaction start](https://www.postgresql.org/docs/18/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT), which can wrongly admit a queued bid after closing. A transaction that rolls back never counts.
5. Insert the next sequence, update the revision and set the effective end to the later of its current value and acceptance plus 30 seconds, bounded by original end plus five minutes. Queue a small change notification inside the transaction. Return the accepted sequence, amount, new minimum, server time and end. A competing equal bid loses on recheck. Never use the client clock or socket arrival order to break ties.

## Closing and recovery

| State or event | Action |
| --- | --- |
| Scheduled or live | Derive status from database time while unresolved. Require open online stores to publish. Block seller pause, switch to off or table mode while a scheduled or live lot exists, with a link to manage it. Do not silently pause the clock. |
| Admin stops store | Block new bids immediately under the store lock. Void unresolved auctions with a reason and notify participants. Preserve existing awards and block new contact disclosure while suspended. Prevent reactivation from reopening voided lots. |
| Timer reaches zero | Show “Bidding closed · checking result” until a result commits. No more bids. Re-read after a simultaneous extension. An overdue job never reopens inventory or changes the time of the last valid bid. |
| Cancelled or no bids | Record the outcome and release the reservation atomically. No buyer request. Seller cancellation races the first bid under the same locks and fails if the bid won that race. |
| Winning bid | Lock and verify the reserved listing. Save the accepted winning bid ID and create one pending award in the auction currency. Keep the reservation intact while the parties arrange handoff. |
| Invalid stock or suspended leader | Keep the reservation in review and alert an admin. Allow a documented resolution to uphold the valid winner or void the auction. Do not pick a substitute winner. |
| Follow-up ends | Seller marks Handed over, records a reason for Release, or the 24-hour deadline expires. Keep the outcome for both accounts. Release and expiry return the item to ordinary inventory. A resolved auction never restarts. |

- Add a bounded, retryable due-auction sweep alongside `src/lib/request-sweep.ts`, run at startup and roughly every five seconds via `src/instrumentation.ts`. Scan candidate IDs without holding auction locks. In a short transaction per ID, lock store then auction, reread the effective deadline and skip already resolved or extended rows. Reuse this function for a protected recovery action. Record overdue count and oldest delay. Handle failures per lot so one bad row cannot stop the sweep.
- Resolve handoff, release and expiry with the same store → auction → award → listing lock order. Use database time after lock waits. Expiry wins at the exact deadline. Only transition from pending once. Handoff decrements stock by one and supplies a new `auction_handoff` stock reason and award reference to the existing trigger. Update the stock reason check, ledger label and CSV, leaving money columns empty. Release and expiry keep quantity unchanged. Set `reservation_released_at` in the same commit. Include overdue awards in the recovery sweep. If a lot is in review, keep it reserved for admin resolution.
- Require the grant and a store-scoped query for the seller's winner view, and a user-scoped query for the winner's private page. Skip the regular request queue, customer record and receipt flow. No proof of payment is requested. Show separate seller counts for auctions awaiting handoff.
- Queue a winner email and seller notice at commit, with authenticated links. Retry failed delivery independently with bounded backoff. In-app results remain available if email fails. Show live outbid feedback in the room. Defer per-bid emails, push subscriptions and automatic WhatsApp messages.

## Live updates, privacy and operations

- Use a small `GET /api/auction/[id]` snapshot with `Cache-Control: private, no-store`. Include public status, revision, high bid, bid count, next minimum, server time, effective end and recent amounts. Add only the signed-in viewer's personal status and, when authorized, their winner reference. Keep identity, session data, IP, contact details and unredacted errors out of public responses, metadata, logs and events. Query seller details separately with the auctioneer grant and a store-scoped join.
- Start with visible-tab polling every three seconds, on focus, on reconnect, after a bid and at the deadline. Back off on failure and stop after a final result. Count down locally from the server sample. Discard older revisions and out-of-order responses. Polling does not decide winners. At 200 open rooms this is about 67 reads per second before actions. Measure before increasing frequency. If too costly, use a dedicated auction event channel with snapshot fallback.
- Add an auction change type to `live.ts`. [Postgres NOTIFY delivers after commit](https://www.postgresql.org/docs/18/sql-notify.html). Reuse the sole dashboard `StoreLive` stream, coalesce bursts and avoid refreshing unrelated dashboard pages on every bid. Chime on a new award only. The existing seller and guest request streams must remain private.
- Update `/terms`, `TERMS_VERSION` and `/help`. Disclose code delivery, bid rules, time extensions, contact visibility, bot checks and retention before participation. Record acceptance with each bid. Keep separate from promo consent. Resolve the winner's verified contact only during active handoff. Keep the final outcome and personal history available in the customer account until deletion or an announced retention limit. Purge temporary verification, retry and abuse records separately. Never add auction participants to promo lists.
- Require fresh verification for bidder deletion. Serialize deletion against bids and awards. During a leading bid or pending award, disable new bids and flag the commitment for resolution before erasure. Otherwise unlink bid identity through a nullable bidder reference, purge auth records and revoke sessions. Guard seller deletion against unresolved lots or active awards before its existing cascade. Once resolved, remove store-owned auction history with the store and explain this in the account deletion warning and bidder history. Verify these paths with real database constraints.

## Delivery sequence

Keep the feature disabled for public use until the full flow passes. Use one reviewable PR per step and update the handoff each time.

| Step | Deliverable | Exit test |
| --- | --- | --- |
| 1. Accounts and verification | Roll out shared identity, explicit grants, invitation retirement and account tools as detailed in the linked plan. | Verify a customer cannot create a store, a vendor cannot host auctions without a grant and the same approved user can bid at another store. |
| 2. Seller publishing | Auction schema and guards, inventory picker, review, publish, cancel, storefront entry, shareable read-only page and proxy changes. | Two simultaneous publishes reserve once. Race claim creation, cart send, quick sale, quantity edit, import, removal, void restock and expired offline sale against reservation. Wrong-store links return 404. |
| 3. Bidding | Bid history, atomic acceptance, countdown, confirmation, polling, private history and seller updates. | Real PostgreSQL tests for simultaneous equal and increasing bids, idempotent retries, leader and owner denial, min/max, deadline wait, extension cap and clock skew. No losing hold. Verify currency lock, fractional rules and exact values from form to history. |
| 4. Winner handoff | Finalizer, local-currency award, outcome notices, review, release, expiry, account deletion and retention. | Race two closers, a bid and a store suspension. Kill and restart after deadline. Assert exactly one result, one award if applicable, no reservation gap, no automatic sale and no duplicate notices. Race expiry against handoff. Check one stock movement at most and unchanged USD totals. |
| 5. Pilot | Terms and guide, accessibility, monitoring, staging exercise and one opted-in online store. | Two independent bidders plus seller through a production build. Verify anonymous browsing, phone and desktop, reconnect, winner privacy, hold expiry and unchanged guest carts, claims, seller receipts and ledger. |

**Release checks.** Run the normal migration drift and upgrade checks, lint, types, Vitest with disposable PostgreSQL 18, and production-mode Playwright with test outbox and axe. Exercise a burst of 200 competing bids with distinct synthetic accounts, including lock waits across the deadline. Verify monotonic accepted amounts, no late acceptances, correct extensions and one winner. Track bid latency, rejected reasons, transaction retries, overdue closes and failed notices without logging identities. Verify backup and restore before the pilot.

**Rollback.** Disable new publications first. Keep the bidder login, current rooms, reservation guards, finalizer and private results available for existing lots. For an integrity incident, stop new bids and put affected lots into explicit review with participant notices. Drain active reservations and holds before reverting code that enforces them. Keep additive migrations in place.

## Product choices to confirm before build

1. Is the online-only, one-copy pilot sufficient, or do table stores and multi-copy listings need to participate immediately?
2. Keep the bounded extension or choose a fixed closing time? Keep the 24-hour contact window or let sellers set it?
3. Is verified email enough for handoff? Requiring WhatsApp would change consent and retention.
