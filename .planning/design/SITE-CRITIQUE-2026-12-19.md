# TCGmart site and account design critique

⚠️ DEGRADED: single-context (independent assessments were not run)

## Scope and verdict

The marketplace has a distinctive collector identity. The ticket motif, real card art and orange accents give the public pages personality. The main weakness is the handoff from browsing to making a decision. Mobile bidders scroll past the artwork before seeing the price and deadline. The back office also mixes compact poster typography with dense operational information.

The review covers the landing page, storefront, auction room, account, vendor access, dashboard, auction publishing, inventory, login and terms. Evidence includes the existing Chromium captures at 320 × 700, 390 × 844 and 1440 × 900, source review and local test data. The captures precede the changes in this branch. Physical safe areas, screen readers and field performance remain unverified. The detector could not load its native engine, so there are no reliable automated findings or overlay. The visual review is qualitative and uses one context.

## Design health

| Heuristic | Score / 4 | Evidence and next improvement |
| --- | --- | --- |
| Visibility of status | 2 | F1, F4 → 3 |
| Match with real life | 3 | F5 → 4 |
| Control and freedom | 2 | F13 → 3 |
| Consistency and standards | 2 | F5, F18 → 3 |
| Error prevention | 3 | F2, F7 → 4 |
| Recognition over recall | 2 | F1, F7 → 3 |
| Efficiency | 2 | F4, F7 → 3 |
| Aesthetic and minimal design | 3 | F8, F10 → 4 |
| Error recovery | 2 | F4 → 3 |
| Help and documentation | 2 | F7, F11 → 3 |
| **Total** | **23 / 40** | Needs work |

## What works

- The landing hero uses recognizable card artwork and clear primary and secondary actions.
- Account tabs group bids, watchlist, orders and settings, with seller and admin tools separate.
- Dashboard store status and optimistic state feedback help vendors understand whether buyers can submit requests.

## Findings

| ID | Priority | Location and observation | Recommendation |
| --- | --- | --- | --- |
| F1 | P1 | Auction room on phones puts the full artwork before price and time. Review bid starts at y=1245 at 390 × 844. | Put price, deadline and review action together near the top. Offer an enlarged artwork view and preserve explicit bid confirmation. |
| F2 | P1 | Auction room price stress case expands the document to 454 px on a 320 px screen. | Allow grid children to shrink and wrap currency and amount without hiding digits. Test all supported decimal scales. |
| F3 | P1 | Proportional figures in the room shift as time and price change. | Use tabular figures, padded timer units and right-aligned list amounts. |
| F4 | P1 | Watch saves wait for the server and disable all five controls in the delayed test. | Update only the selected heart immediately, restore on failure and announce errors. Never optimistically declare a bid accepted. |
| F5 | P1 | Mobile hamburger opens a store directory. Dashboard and public navigation both say Auctions. | Make the menu show primary destinations. Label public browsing and auction management explicitly. |
| F6 | P2 | Marketplace heart measured 38 × 38 and Sort 112 × 36. Room navigation links were 24 px tall. | Aim for 44 px frequent targets and 48 px bid review. Enlarge hit areas without enlarging icons. |
| F7 | P2 | Auction publishing uses a native selector over inventory capped at 5,000. Duration is entered in minutes. | Add a searchable, keyboard-operable combobox with set and condition, common durations and a local closing time preview. |
| F8 | P2 | Desktop seller instructions reached 109 characters per line and terms reached 86. | Limit explanatory copy to around 60–70 characters per line. Keep forms responsive. |
| F9 | P2 | Custom item link leaves a single word on a second line. At 320 px the admin shortcut squeezes the account heading. | Shorten to Add a custom item. Let the account heading and admin action wrap gracefully. |
| F10 | P2 | Local load shifts were small, with a maximum of 0.0085 across 30 loads. Live bot checks were absent. | Reserve widget space and measure field CLS at the 75th percentile. Keep transient messages away from bid controls. |
| F11 | P2 | Dashboard has bottom safe-area padding, while marketplace notices use a percentage top offset. | Test installed mode, landscape and keyboard on real phones. Respect safe-area insets for pinned controls. |
| F12 | P2 | Marketplace stagger uses 90 ms offsets and can delay the fourth heart until 660 ms. | Reveal actionable content immediately. Keep artwork stagger short and include newly loaded lots. |
| F13 | P2 | Replay forces layout and restarts the deal on repeated taps. | Cancel the previous animation cleanly or finish it before replay. Preserve reduced-motion behavior. |
| F14 | P2 | Storefront intro at 15 px has approximately 8 px lowercase x-height, and 13 px hints approximately 7 px. | Keep important hints and deadlines at 14–16 px. Check font fallback and bright-light readability. |
| F15 | P3 | Compact card titles use tight tracking. | Relax tracking on small card names and test mixed scripts and collector numbers. |
| F16 | P3 | The room uses a text heart while other screens use line icons. | Reuse the same stroked icon and center its visible ink with the label. |
| F17 | P3 | Landing and account accents use different oranges. | Define shared OKLCH tokens with intentional roles and check contrast on paper and dark surfaces. |
| F18 | P3 | Card previews open centrally regardless of the originating card. | Animate near the trigger when practical. Center keyboard openings and return focus on close. |
| F19 | P3 | Store tiles transition artwork into item detail, while auction and watchlist art do not share that continuity. | Reuse a unique artwork transition identity where possible and skip it for reduced motion. |
| F20 | P3 | Dashboard store names can squeeze into tall stacks on desktop. | Allow the status control to wrap below a long name. This branch adjusts the summary layout and heading leading. |
| F21 | P2 | Vendor access previously asked users to choose vendor or auctioneer and complete several overlapping fields. | This branch uses one request with Instagram and ID front/back. Approval covers sales and auctions. |

## Cognitive load

Single focus fails in the auction room because artwork dominates the decision. Chunking is good in account navigation, with four collector tabs. Grouping is good for store status and its actions. Hierarchy fails when the price is below the fold. One-at-a-time decisions work in the bid confirmation flow. Minimal choices fail in the large inventory selector. Working memory is strained when users must scroll between the price and confirmation. Progressive disclosure fails in the old seller request and improves with the unified form. Overall this is moderate cognitive load, with the auction room the most urgent exception.

## Personas and emotional journey

A first-time collector gets an appealing introduction, then has to hunt for the bid deadline. A returning bidder needs fast saved-state feedback and reliable confirmation. A vendor at a busy show needs readable store status and a quick path to inventory and auctions. An administrator needs clear review evidence, private ID access and a visible decision state. The strongest moment is the card reveal. The weakest is uncertainty during an action with real consequences.

## Account and dashboard

Keep the collector tabs and separate selling and admin tools. The new request removes the role selector and asks for an Instagram profile and both sides of an ID. A reviewed vendor receives auction access. Pending requests can be withdrawn. Admins can view private images during review, and the images are deleted after a decision or withdrawal. Existing reviewed sellers receive both permissions in migration 0040. Legacy pending applications without ID must be returned for resubmission.

The dashboard now lets the store name and status control wrap. Further improvements include explicit Browse auctions and Manage auctions labels, a compact mobile status summary, and a searchable auction item picker.

## Suggested order

1. Fix the mobile auction decision layout, price overflow and timer alignment.
2. Make watchlist feedback immediate and recoverable.
3. Clarify navigation and add the searchable auction item picker.
4. Test zoom, keyboard navigation, real device safe areas and reduced motion.
5. Tune small type, palette consistency and shared artwork transitions.
