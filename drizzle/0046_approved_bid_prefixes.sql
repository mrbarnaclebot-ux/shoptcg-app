CREATE TABLE "auction_bid_prefix" (
	"auction_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"bidder" text NOT NULL,
	"prefix" text NOT NULL,
	CONSTRAINT "auction_bid_prefix_auction_id_seq_pk" PRIMARY KEY("auction_id","seq"),
	CONSTRAINT "prefix_only" CHECK (length("auction_bid_prefix"."prefix")>0 and position('@' in "auction_bid_prefix"."prefix")=0)
);
--> statement-breakpoint
ALTER TABLE "auction_bid_prefix" ADD CONSTRAINT "auction_bid_prefix_bidder_user_id_fk" FOREIGN KEY ("bidder") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_bid_prefix" ADD CONSTRAINT "auction_bid_prefix_auction_id_seq_auction_bid_auction_id_seq_fk" FOREIGN KEY ("auction_id","seq") REFERENCES "public"."auction_bid"("auction_id","seq") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Owner confirmed permission for these eight original Charizard bids only.
-- Snapshot the local part once so changing the account email never changes this label.
INSERT INTO "auction_bid_prefix" ("auction_id", "seq", "bidder", "prefix")
SELECT b.auction_id, b.seq, b.bidder, split_part(u.email, '@', 1)
FROM auction_bid b JOIN "user" u ON u.id = b.bidder
WHERE b.auction_id = '2e5cf80a-00e8-462c-8fc9-1df6ea56021d'
  AND b.seq BETWEEN 1 AND 8
  AND b.terms = '2026-12-21'
  AND position('@' in u.email) > 1
  AND length(u.email) - length(replace(u.email,'@','')) = 1;
