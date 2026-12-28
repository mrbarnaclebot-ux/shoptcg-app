import type { Metadata } from "next";
import { PublicFooter, PublicHeader } from "@/components/public-chrome";
import { TERMS_VERSION } from "@/lib/requests";

export const metadata: Metadata = {
  title: "Terms and privacy",
  description:
    "How orders, storewide sales, auctions, payments and personal data work on TCGmart.",
  alternates: { canonical: "/terms" },
};

// Each request stores the version its buyer agreed to, so the date can't drift.
const updated = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(`${TERMS_VERSION}T00:00:00Z`));

export default function TermsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PublicHeader />
      {/* The terms are a printed handout: one sheet of paper on the hall. */}
      <main
        id="main"
        tabIndex={-1}
        className="paper mx-auto mb-16 w-full max-w-[68ch] leading-relaxed flex-1 px-5 pt-10 pb-12 md:px-12"
      >
        <article className="flex flex-col gap-4 text-muted-foreground [&_h2]:mt-6 [&_h2]:border-t-[1.5px] [&_h2]:border-text [&_h2]:pt-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-foreground">
          <h1 className="font-display text-display font-black text-foreground">
            Terms
          </h1>
          <p className="text-sm">Last updated {updated}.</p>
          <p>
            TCGmart helps collectors and independent sellers trade cards. The
            seller is responsible for the listing, condition, authenticity,
            price, delivery and resolving purchase issues. Check the seller’s
            policies and the total cost before ordering. Market values and
            converted prices are estimates.
          </p>
          <nav
            aria-label="Terms sections"
            className="flex flex-wrap gap-x-5 font-bold underline [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center"
          >
            <a href="#orders">Orders</a>
            <a href="#auctions">Auctions</a>
            <a href="#privacy">Privacy</a>
            <a href="#returns">Returns</a>
            <a href="#contact">Contact</a>
          </nav>
          <h2 id="orders">Online orders and payment deadlines</h2>
          <p>
            Bank transfers are prepayments. The 24-hour payment window begins
            when you place your order. Acceptance by the seller does not restart
            it. Pay promptly and ask the seller to confirm receipt. If the
            seller has not marked the order paid by the displayed deadline, the
            reservation expires automatically and the cards return to available
            stock. TCGmart cannot detect an external payment.
          </p>
          <p>
            If you paid and the order expired, contact the seller with your
            order code and payment reference before ordering again. Do not send
            a second payment. The seller must check the transfer and arrange
            fulfillment or a refund as appropriate.
          </p>
          <p>
            Cash on delivery, cash at pickup and orders with no prepayment
            selection have no automatic payment deadline. A buyer can cancel a
            pending order and the seller can release an unpaid order. The
            deadline shown on an existing order still applies. Table requests,
            claims and auction handoffs have separate rules.
          </p>
          <h2>Storewide sales</h2>
          <p>
            One promotion can apply to available retail listings, including
            fixed prices and newly added stock. We calculate the discount from
            each current regular price, round each unit to cents and then total
            the order. A regular price may change with the market. Reserved
            units, auctions and claim events are excluded. Adding to your cart
            does not reserve a price. Review any changes before sending.
            Starting, pausing or ending a sale does not change a submitted
            quote. Promotional prices cannot be combined with another order
            discount.
          </p>
          <h2 id="returns">Delivery, returns and disputes</h2>
          <p>
            Agree on shipping charges, delivery timing, pickup and return
            arrangements with the seller. If an item is missing, damaged,
            counterfeit or materially different from its listing, keep your
            receipt, packaging and photos. Contact the seller promptly to
            request a solution. Report suspected fraud or unresolved concerns to
            support. Nothing in these terms limits any consumer rights that
            apply to you.
          </p>
          <h2 id="privacy">Privacy and personal data</h2>
          <ul className="list-disc pl-6">
            <li>
              Vendors: your email address and password, used to sign you in.
              Passwords are stored only as a one-way hash. An online store can
              add bank details, which buyers who pay by transfer see, and a
              WhatsApp number, which buyers can message from your item pages and
              their order.
            </li>
            <li>
              Collector accounts use a verified email. We keep your watchlist,
              bids and linked order history while your account and the relevant
              listings or stores exist. Store verification submissions include
              your Instagram profile link and photos of the front and back of
              your ID for admin review. ID images are encrypted while pending
              and removed when the request is reviewed or withdrawn.
            </li>
            <li>
              Buyers: your name and email, only when you send a request to a
              vendor, so they can confirm the sale and email your receipt; for
              delivery or pickup from an online store, your phone and, for
              delivery, your address; and your WhatsApp number when you join a
              claim event.
            </li>
            <li>
              Promotions: only if you tick the optional box. You can unsubscribe
              from any promo email.
            </li>
          </ul>
          <h2 id="auctions">Auctions</h2>
          <p>
            Vendors must upload their own public photos of the front and back of
            the exact item offered, including any damage. Stock images are not
            permitted. Inspect both photos before bidding.
          </p>
          <p>
            Confirm bids only if you intend to complete the handoff. Bid in the
            displayed currency. No self-bidding, manipulation or withdrawals. A
            bid in the final 30 seconds restores 30 seconds, up to five minutes
            past the original close. The highest accepted bid wins unless an
            admin voids the auction. We share only the winner’s verified email
            with the seller during the 24-hour handoff window. Arrange
            completion directly with the seller. We do not process auction
            payments. Verification covers the seller application and does not
            guarantee an item’s authenticity.
          </p>
          <p>
            If a win is unclaimed, the seller can release the card or offer it
            to the runner-up at their last bid. They have 24 hours to accept or
            decline. Acceptance starts a new 24-hour handoff and shares their
            verified email with the seller. Only a completed handoff deducts
            stock.
          </p>
          <p>
            Complete your collector profile before bidding. Your permanent
            @username is your public bidder name across auctions. Everyone
            viewing the auction can see it with your new bids. Usernames are
            self-selected and do not verify identity. Your profile photo and
            display name are private by default. We suggest your display name at
            checkout. You can edit it before sending your order to the seller.
            If you placed bids before setting up your profile, you must confirm
            that your public username will replace your earlier bidder numbers
            or auction names. Earlier bids keep their original labels until
            then, except where bidders have explicitly agreed to display their
            email prefix temporarily. Deleting your account removes your bidder
            names.
          </p>
          <p>
            We use a hashed network address to check for related bids for up to
            30 days. Admins can review repeated missed handoffs or unusual
            activity and pause bidding for seven days.
          </p>
          <p>
            Resolve active commitments before deleting an account. Deletion
            removes watches and unlinks retained bid records. Seller deletion
            removes that store’s auction and purchase history.
          </p>
          <h2>Browsing a store</h2>
          <p>
            While you are on a vendor&apos;s page, your browser keeps a random
            id for that store. It lets the vendor see how many people are
            looking and what is in your cart before you send it, shown under a
            short tag like K7P. It holds no name, email or address, is not
            shared between stores, and visit records are deleted after 30 days.
          </p>
          <h2>Buyer requests</h2>
          <p>
            Online orders and claim events require a verified account and a
            username. At a table you can send a request as a guest. When you
            send a cart, the vendor sees your name, your email, what you asked
            for and, at an online store, how you chose to get it and pay, with
            any phone and delivery address you gave. The items are held for 15
            minutes at a table. Bank transfer orders follow the 24-hour rule
            above. If the request doesn&apos;t end in a sale, your details are
            deleted after 30 days. Your phone and address are deleted after 30
            days either way. To limit how many requests one place can send, we
            keep a one-way hash of your network address with each request,
            deleted along with your name and email. Promo emails are separate:
            they need the optional box, which starts unticked.
          </p>
          <h2 id="claim-events">Claim events</h2>
          <p>
            To join a vendor&apos;s claim event you give your name, WhatsApp
            number and email. The vendor sees them with what you claimed, so
            they can message you on WhatsApp to arrange payment and email your
            receipt. Each claim holds the item until the vendor marks it paid,
            or until the time to pay after the event runs out. Joining runs a
            Cloudflare Turnstile check that you are a person, which Cloudflare
            processes under its own privacy policy. A vendor can release your
            claims or block your number and email from their events. Your phone
            number is deleted after 30 days, and your name and email too if
            nothing was sold.
          </p>
          <h2>Store images</h2>
          <p>
            A vendor&apos;s banner, profile image and item photos are public and
            are kept with Pinata, our file storage provider. Only upload images
            you have the right to use. We may remove any image.
          </p>
          <h2>What we do not do</h2>
          <p>
            We do not sell your data. Beyond the vendor you deal with, it goes
            only to the services that run tcgmart, listed below.
          </p>
          <h2>Services we use</h2>
          <ul className="list-disc pl-6">
            <li>
              Railway hosts the app and database, including encrypted ID images
              held while vendor applications are pending.
            </li>
            <li>
              Resend delivers sign-in codes, order linking codes, account emails
              and receipts. It gets the address and the message, which for a
              receipt includes your name and what you bought.
            </li>
            <li>
              Pinata stores public store and item images. It does not receive ID
              images.
            </li>
            <li>
              Sentry gets a report when something breaks: the error, the page
              and the browser. We send it no names, emails or other personal
              details.
            </li>
            <li>
              Cloudflare Turnstile checks sign-in code requests and claim-event
              joins. It gets your IP address and what its check reads from your
              browser.
            </li>
          </ul>
          <h2>Payments</h2>
          <p>
            tcgmart never takes, holds or sends money. At a table you pay the
            vendor in person. An online store arranges payment and delivery or
            pickup with you, for example cash on delivery or at pickup, or a
            bank transfer to the account the vendor shows you after you order.
            The vendor books any courier; tcgmart doesn&apos;t ship.
          </p>
          <h2 id="contact">Contact and privacy requests</h2>
          <p>
            Contact your seller about payment or delivery. For account issues,
            abuse reports, access to your personal data, corrections or deletion
            requests, email
            <a
              href="mailto:mrbarnclebot@gmail.com"
              className="flex min-h-11 w-fit max-w-full items-center font-semibold underline underline-offset-4 [overflow-wrap:anywhere] hover:bg-black/10"
            >
              mrbarnclebot@gmail.com
            </a>
            Include the store name and order code if relevant. Never email
            passwords, ID photos or full bank details. We may ask you to verify
            account ownership.
          </p>
        </article>
      </main>
      <PublicFooter />
    </div>
  );
}
