# Account, vendor and auction review

## Independent follow-up

Astra 6.3 reviewed the source for the collector, admin and seller journeys. The review identified four issues addressed in this phase.

- A late handoff confirmation could report success after expiry. Report expiry and link to inventory so the seller can check stock. Cover the deadline race with a database test.
- Disable edits during publication so the displayed photos, terms and item match the submission.
- Align visual order and keyboard order in the mobile account menu.
- Provide a retry action for unavailable photos in the auction room and zoom dialog.

## Flow decisions

Customers see bids, watches, orders, settings and vendor application status. Vendor approval adds a consistent workspace switch. Admin access is independent. The vendor request retains its inputs on validation errors. A store can search auctionable inventory by name, set or number and use a native keyboard-accessible selector. The inventory action preselects one available listing. A tab-local draft remembers pricing and duration only.

Sellers confirm that two public photos show the exact copy. The server decodes both, checks size and dimensions, rejects identical normalized images and strips metadata before storage. These checks cannot establish authenticity or condition. Older listings are explicitly marked. Bidders can switch sides and zoom before committing. Bid acceptance always comes from the server.

## Account and dashboard critique

The follow-up heuristic review scored the previous flows 21/40. The highest-impact problem was lost work. A store request expired after 24 hours, while the expired list filtered on creation day. By the time a seller returned, the order could be absent from both lists. The same screen treated a store order like a quick table sale, with no clear distinction between acceptance and money received. Repeated controls, clipped status text and navigation competing with the first order made small screens harder to scan.

The release uses the approved workflow. A new order reserves the cards immediately. Accept order changes the status to Awaiting payment. Mark paid opens the payment review from either stage. Only recording the sale changes stock. Mark unclaimed confirms every line and quantity, then releases the full reservation. Hidden listings stay hidden. Closed orders are searchable and link to the original items or the receipt. Previously expired orders never reserve stock again.

The account switch separates personal purchases from store orders. Vendors see the same controls in both workspaces. Online orders use compact tickets, visible ages and status filters. Alert preferences follow the inbox. Inventory actions and filtering remain available on a narrow screen. Auction review includes the two condition photos, the amount, currency and closing time.

Astra 6.3 also checked the revised order flow. The server now rejects mode changes at submission and prevents adding cards to online reservations. Repeat sends take buyers back to their own open orders with a clear warning that changed checkout details were not sent. Two open reservations give buyers links for resolving them. The seller sees when contact and delivery information will be cleared after 30 days.

## Verification

The final local unit and integration run passed 431 tests with two skipped. The first local browser run passed 32 journeys, including show-day sales on desktop, phone and tablet. Five focused checks passed after the mobile changes, including a 320px layout check and a scan for serious accessibility issues. The hosted suite exposed an early refresh when Accept order changed to Saving. The check now waits for the seller’s confirmed status and observes the buyer’s live update. A seeded upgrade check verifies active and expired orders, previews and table holds against migration 0042. Browser coverage includes direct dashboard URLs, vendor application and approval, collector tabs, admin access, publishing, watchlist, bid confirmation and keyboard focus. Use synthetic images and a disposable database for writes. Physical screen readers, installed-device safe areas, live image storage and field performance need separate checks. Automated scans do not establish WCAG conformance.
