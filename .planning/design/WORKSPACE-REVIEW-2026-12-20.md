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

## Verification

The local suite passed 425 unit and integration tests with two skipped. Browser coverage includes direct dashboard URLs, vendor application and approval, collector tabs, admin access, publishing, watchlist, bid confirmation and keyboard focus. Use synthetic images and a disposable database for writes. Physical screen readers, installed-device safe areas, live image storage and field performance need separate checks. Automated scans do not establish WCAG conformance.
