# Account and vendor flow review

## Scope and evidence

Astra 6.3 independently reviewed the collector account and vendor dashboard flows against usability, accessibility and interaction design principles. The review used source inspection and available desktop and mobile captures of the prior release. The baseline scored 24/40 in the review rubric. This is a qualitative score, not an accessibility certification. No signed-in production account was accessed for the review.

This follow-up addresses the highest-impact findings. Browser tests use disposable accounts and stock. Physical devices, assistive technology and production account data still need separate validation.

## Collector and account flows

| Flow | Review and outcome | Follow-up |
| --- | --- | --- |
| Sign in and return | Keep the destination after sign-in. Password setup from account settings now returns there. Old dashboard account links open the unified settings page. | Email resend still reloads the page. |
| Account navigation | Collector tabs remain separate from selling and admin tools. Dashboard now links directly back to My account. | Check navigation with long names and zoom on real devices. |
| Bids | Show status, price and relevant deadline on each row. Use tabular figures for amounts. | Dates are explicitly UTC. Browser-local dates would be easier to scan. |
| Watchlist | Saved state is visible immediately in the auction room, with failure feedback and a refresh. | Exercise interrupted connections with assistive technology. |
| Bid review | Mobile shows price and time before artwork. Review moves focus to confirmation and Back returns it to the input. A cleared input stays clear. Bids require server confirmation. | Verify landscape and software keyboard behavior on physical phones. |
| Orders | Keep receipt linking behind disclosure. Empty orders lead to the marketplace. Old store names can resolve when linking a receipt. | Date grouping still uses UTC. |
| Settings | Separate password, email and deletion controls. Passwordless users can set a password and return to settings. | Account deletion and email changes need periodic security and accessibility regression checks. |
| Vendor request | One form covers store sales and auctions, with Instagram and two ID images. Pending and suspended states are distinct. | Interrupted submissions need clearer recovery and retained non-sensitive fields. ID files should be reselected when needed. |

## Vendor and admin flows

| Flow | Review and outcome | Follow-up |
| --- | --- | --- |
| First store setup | Admins without stores see admin access and the vendor request path. Store navigation is hidden until a store exists. | Check the first-store setup on narrow screens with long names. |
| Dashboard | Store state and requests remain prominent. Manage auctions and My account have explicit labels. | Verify store status changes with slow connections. |
| Requests and handoff | Existing request and sale flows retain their status and confirmation controls. | Review interrupted submissions and offline recovery with real devices. |
| Inventory | Auction-reserved items show their reservation and a route to management. Price setup opens and focuses the price field. | Check bulk actions alongside reservations and long item names. |
| Auction selection | Search by name, set or number before using the native selector. Exclude held or reserved items. | Large catalogs need a server-backed search beyond the current inventory limit. |
| Publish auction | Management appears first when auctions exist. The form retains draft values after validation errors and explains the reservation. | Add common durations and a local closing-time preview. Drafts do not persist across navigation. |
| Manage auctions | Active and handoff-pending auctions appear before completed ones. Display the seller time zone. | Check expired and rapidly changing auctions under concurrent updates. |
| Cancel or settle | Cancel, release and handoff require a confirmation explaining the stock effect. Release requires a reason. Going back restores focus. | Verify winner contact access and failure recovery during a deadline change. |
| Store settings | The More menu groups work and settings, with consistent auction naming. Desktop More opens a tools overview. | Optional onboarding prompts can still feel repetitive. |
| Admin review | Admin review remains separate from collector and seller work. Existing review decisions protect ID access and delete stored ID images after a decision. | Verify keyboard and screen-reader use for the private image viewer and review controls. |

## Design standards

Use clear hierarchy, consistent labels and visible feedback. Keep amounts aligned with tabular figures and allow long names and prices to wrap. Preserve readable type, comfortable line length and touch targets. Use native controls with visible focus, meaningful labels and explicit confirmation for consequential actions.

Motion should communicate state, respect reduced-motion preferences and allow interruption. Keep action controls available during reveals. Use safe-area padding for fixed navigation. Check contrast and focus against WCAG 2.2 AA, including the applicable exceptions. Follow WAI-ARIA guidance when building a custom combobox. The current picker uses a labeled search field and native select.

## Verification limits

Automated browser checks cover representative account, auction and vendor journeys at desktop and mobile viewport sizes. They cannot establish full WCAG conformance. Manually test 200% and 400% zoom, keyboard-only navigation, VoiceOver or TalkBack, landscape, safe areas, reduced motion, interrupted connections and long multilingual names before claiming full coverage.

References

- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)
