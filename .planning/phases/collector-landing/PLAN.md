# Collector landing page

Design proposal, 2026-12-18. [Interactive mockup](../../design/mockups/collector/index.html) · [Motion walkthrough](../../design/mockups/collector/scroll.mp4) · [Desktop](../../design/mockups/collector/desktop.png) · [Phone](../../design/mockups/collector/mobile.png) · [Account plan](../collector-accounts/PLAN.md) · [Auction plan](../auctions/PLAN.md)

## Production differences

The Next.js landing page now uses a four-card gallery with a replayable entrance. Each real auction has its own public page. The gallery label names the card instead of assigning a bid to a sample. The verified strip only appears when eligible stores exist. Auction prices and watch actions use the database. The static prototype remains a separate reference with demo data.

## A collector's first visit

Keep tcgmart's dark show floor, paper and orange, Big Shoulders and Schibsted Grotesk. Lead with the cards collectors want to find. Give sellers a separate route from the header and a story below the auctions. Replace the current Get an invite campaign and update the title, description and social preview in `src/app/layout.tsx`.

1. **Navigation.** Auctions, Stores, Sell with us, Watchlist and Sign in. On phones, keep the heart and account visible and move the other destinations into the menu. Logged-in users see My account with access to their authorized seller workspace.
2. **Find your chase card.** Layer three collectible cards over a printed orange sun, ink rays and small foil highlights. The top card links to the featured auction with its exact current bid and ISO currency. Explore auctions jumps to the live lot grid. Browse stores opens the full directory. A signed-in user can return to the auction after login without placing a bid.
3. **Verified stores.** A horizontally moving strip of icons and store names sits directly below the hero. Each opens the current store. The fixed Verified stores label opens the searchable directory. Keep the pause control independent from the page scroll. Use a stable daily shuffle so the same vendors do not always get the first slot.
4. **Live auctions.** Show the next four auctions to close. Each card carries condition or grade, number, seller, exact local amount, countdown, bid count and heart. Support ending soon and most bids. Never sort mixed currencies by raw price. Production adds View all, search by card or set, currency filters and pagination. Keep details, sign-in and bid confirmation separate. If there are no live lots, use scheduled listings with their start times and a watch action. If neither exists, feature active store inventory and make Browse stores the main action.
5. **Bring your trade binder.** Retain the existing card-show photo to connect the redesigned storefront with real table sellers. Request verification leads to the shared account application with Store vendor, Auctioneer or Both. Preserve Help, Terms and the existing affiliation disclaimer in the production footer.

## Data and motion

- Query stores from the database by current grants and store state. Show only opted-in, reviewed vendor profiles with an active public store, a valid name and no suspension. Use the existing avatar URL or an accessible initial fallback. Require the auctioneer permission separately for auction exposure. Validate the store when opening it and remove it from discovery on suspension, revocation or opt-out. Avoid showing badges based on login, an old invite or an uploaded icon. The demo's store names and logos are fictional.
- Return the minimum public data from a store directory query. Limit the initial result and fetch the rest on demand. Keep interactive thumbnails light and reuse the storefront safe-image policy. Isolate the private watchlist, account and bid state under Suspense. Batch-refresh the visible auction summaries and reload the authoritative auction before any confirmation. Never expose individual bidder identities.
- On entry, stagger the two headline lines, deal three branded sleeves 150 ms apart and reveal the static product images. Follow with foil, stars and a bouncing price ticket. The entrance settles in under two seconds. The circular arrow replays it without resetting bids or focus. Keep all controls usable throughout.
- Let the sun, ink rays, stars and price ticket move at different speeds on scroll. Move the foil highlight on precise pointers. Use a one-time reveal for the auction grid with staggered color wipes, timers and hearts. Lift the seller photo and application copy on entry. Keep native scrolling. Reserve image space to avoid layout shifts. Pause unnecessary work off screen.
- A heart opens sign-in when needed and shows a brief watchlist confirmation. Confirming a demo bid updates the leading amount and triggers a gavel notification with a small confetti burst. Keep the saved or leading state visible after the transient notification disappears. Production must wait for the server to acknowledge the action. Suppress decorative motion, replay and confetti when reduced motion is requested.
- For a seamless strip, mark visual duplicates as hidden from assistive technology and remove their tab stops. Provide a static directory link. Pause on hover or keyboard focus, visible pause button, hidden document and off-screen state. Ensure focused originals scroll into view. Under reduced motion or data saving use a static swipeable row and disable parallax, foil and reveal effects. For a handful of stores show a stationary row. With zero eligible stores, hide the strip. Do not repeat a single seller to suggest broader participation.
- In Next.js, replace the large hero movie with responsive, optimized card images. Preload only the front card and reserve aspect ratios. Load the seller photo lazily. Test a 390px phone on constrained network and CPU with the project's 2.5-second LCP target. Check 320px, tablet, wide desktop, keyboard, 200% zoom, reduced motion, high contrast, axe and no-script access to ordinary links.

## Prototype scope

Open `index.html` in the project. Try the hero card, Continue as Sam, confirm a sample bid, save a heart and open My account. The Settings tab leads to a demonstration seller application. All actions use temporary in-memory state. No email is sent, no application is recorded and no bids are real. The prototype demonstrates the layout, motion and selected flows. Production requires the account, permissions, stock and currency safeguards in the linked plans. No routes or assets in the running app were replaced.

### Card images

The prototype uses four unmodified PNG files from the [Pokémon TCG API](https://docs.pokemontcg.io/api-reference/cards/get-card/). Use the card ID in `GET /v2/cards/{id}` and read `images.large`. The local copies in [art](../../design/mockups/collector/art/) keep the preview independent of API availability. The names, sets and collector numbers identify real cards. The stores, prices and bids are examples.

| Card | Set | ID and image source |
| --- | --- | --- |
| Charizard ex #199 | Scarlet & Violet—151 | [sv3pt5-199](https://images.pokemontcg.io/sv3pt5/199_hires.png) |
| Blastoise ex #200 | Scarlet & Violet—151 | [sv3pt5-200](https://images.pokemontcg.io/sv3pt5/200_hires.png) |
| Venusaur ex #198 | Scarlet & Violet—151 | [sv3pt5-198](https://images.pokemontcg.io/sv3pt5/198_hires.png) |
| Umbreon VMAX #215 | Evolving Skies | [swsh7-215](https://images.pokemontcg.io/swsh7/215_hires.png) |

The [API deprecation notice](https://docs.pokemontcg.io/api-reference/cards/get-card/) says registration is closed and existing keys work through March 1, 2027. For launch, evaluate Scrydex and image usage terms before choosing a catalog provider. Keep the lookup server-side behind a replaceable adapter. Preserve provider, source ID and image provenance. Use authorized photos of the actual lot to establish condition. A catalog reference cannot establish grade, authenticity or condition. Keep the existing production image policy in place.

### Earlier artwork exploration

The original [card sheet](../../design/mockups/collector/cards.webp) is retained for reference only. The current mockup uses the API images above. The local typefaces are the project's Latin web fonts, with their original OFL files beside them.

#### Original card artwork prompt

> Create a single high-resolution portrait product artwork sheet with EXACTLY FOUR different original collectible trading card fronts in a perfectly regular two by two grid. Aspect of entire canvas 5:7 portrait. The four straight upright cards tile the canvas EXACTLY, equal 50% by 50% quadrants. Full bleed to edges. Each card fills its entire quadrant. No spacing, no external mockup, no rotation, no perspective, no shadows cast, no backdrop or other objects. All four feature different fully illustrated, lavish holographic rare monster cards in the same premium Japanese trading card series. Each has a thin engraved prismatic silver foil border with fine rainbow glitter foil etched effects, beautifully composed bold readable top name in bold italic white lettering outlined in black, top right a small element medallion and HP, a tiny silver and gold star rarity mark and serial in bottom left. Include 1 short attack name and power near the bottom in a neat minimal translucent bar. NO big text boxes. Large dynamic breathtaking full-art illustrations cover the cards, with the subject's face clearly visible even at thumbnail size. Bold inky tapered anime linework, intense motion and highly detailed cel-shaded illustration with intricately rendered backgrounds, jewel colours and dramatic lighting. A rare holographic collectible, physical iridescent filigree accents. Original creature designs, no existing franchise, no logos.
>
> TOP LEFT quadrant: "Solarion" — heroic fierce WHITE and orange-gold mythic REARING DRAGON with large sweeping wings, white face swept left roaring, golden spiraled horns, vivid cyan eyes, black shadow forms, wreathed in ribbons of red-orange FIRE and embers climbing above a high mountain shrine, bright blazing sunset. Golden flaming hero, not too busy.
>
> TOP RIGHT: "Riptide" — magnificent cobalt and icy cerulean blue finned sea leviathan diving through towering white stylized curling waves at midnight, sapphire star sky, moon behind the head.
>
> BOTTOM LEFT: "Bloomtail" — whimsical yet powerful little green long-eared forest spirit animal, big emerald eyes, enormous flowing mint and pink flower tails, leaping through pink cherry blossoms around a mossy temple, luminous turquoise forest.
>
> BOTTOM RIGHT: "Nocturne" — purple black celestial winged shadow cat with gold markings, bright piercing eyes, lunging through a magenta violet galactic night with a crescent and aurora.
>
> CRITICAL: all four cards perfectly aligned and of identical size, each card extends to the very outer edge of its quadrant, no gutters. Two cards on top and two below, all FOUR shown in FULL.
