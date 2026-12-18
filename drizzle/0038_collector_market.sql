CREATE TABLE "auction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"listing_id" uuid NOT NULL,
	"title" text NOT NULL,
	"image" text,
	"description" text NOT NULL,
	"currency" text NOT NULL,
	"scale" integer NOT NULL,
	"opening" bigint NOT NULL,
	"increment" bigint NOT NULL,
	"starts" timestamp with time zone NOT NULL,
	"original_end" timestamp with time zone NOT NULL,
	"ends" timestamp with time zone NOT NULL,
	"result" text,
	"reason" text,
	"closed" timestamp with time zone,
	"released" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auction_window" CHECK ("auction"."original_end" > "auction"."starts" and "auction"."ends" between "auction"."original_end" and "auction"."original_end"+interval '5 minutes'),
	CONSTRAINT "auction_amounts" CHECK ("auction"."opening" between 1 and 999999999999 and "auction"."increment" between 1 and 999999999999 and "auction"."scale" between 0 and 3)
);
--> statement-breakpoint
CREATE TABLE "auction_award" (
	"auction_id" uuid PRIMARY KEY NOT NULL,
	"seq" integer NOT NULL,
	"reference" uuid DEFAULT gen_random_uuid() NOT NULL,
	"deadline" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolution" text,
	"resolved" timestamp with time zone,
	"reason" text,
	CONSTRAINT "auction_award_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "auction_bid" (
	"auction_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"bidder" text,
	"amount" bigint NOT NULL,
	"attempt" uuid NOT NULL,
	"terms" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auction_bid_auction_id_seq_pk" PRIMARY KEY("auction_id","seq"),
	CONSTRAINT "bid_retry" UNIQUE("auction_id","bidder","attempt"),
	CONSTRAINT "bid_amount" CHECK ("auction_bid"."amount" between 1 and 999999999999)
);
--> statement-breakpoint
CREATE TABLE "seller_access" (
	"user_id" text PRIMARY KEY NOT NULL,
	"vendor" boolean DEFAULT false NOT NULL,
	"auctioneer" boolean DEFAULT false NOT NULL,
	"reviewed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seller_application" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	"name" text NOT NULL,
	"region" text NOT NULL,
	"evidence" text NOT NULL,
	"decision" text,
	"feedback" text,
	"reviewer" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "watch" (
	"user_id" text NOT NULL,
	"auction_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "watch_user_id_auction_id_pk" PRIMARY KEY("user_id","auction_id")
);
--> statement-breakpoint
ALTER TABLE "stock_move" DROP CONSTRAINT "stock_move_reason";--> statement-breakpoint
ALTER TABLE "request" ADD COLUMN "buyer_user_id" text;--> statement-breakpoint
ALTER TABLE "auction" ADD CONSTRAINT "auction_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction" ADD CONSTRAINT "auction_listing_id_listing_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listing"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_award" ADD CONSTRAINT "auction_award_auction_id_auction_id_fk" FOREIGN KEY ("auction_id") REFERENCES "public"."auction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_award" ADD CONSTRAINT "auction_award_auction_id_seq_auction_bid_auction_id_seq_fk" FOREIGN KEY ("auction_id","seq") REFERENCES "public"."auction_bid"("auction_id","seq") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_bid" ADD CONSTRAINT "auction_bid_auction_id_auction_id_fk" FOREIGN KEY ("auction_id") REFERENCES "public"."auction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_bid" ADD CONSTRAINT "auction_bid_bidder_user_id_fk" FOREIGN KEY ("bidder") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seller_access" ADD CONSTRAINT "seller_access_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seller_application" ADD CONSTRAINT "seller_application_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seller_application" ADD CONSTRAINT "seller_application_reviewer_user_id_fk" FOREIGN KEY ("reviewer") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch" ADD CONSTRAINT "watch_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch" ADD CONSTRAINT "watch_auction_id_auction_id_fk" FOREIGN KEY ("auction_id") REFERENCES "public"."auction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "auction_reservation" ON "auction" USING btree ("listing_id") WHERE "auction"."released" is null;--> statement-breakpoint
CREATE INDEX "auction_deadlines" ON "auction" USING btree ("ends") WHERE "auction"."result" is null;--> statement-breakpoint
CREATE INDEX "auction_store" ON "auction" USING btree ("store_id","ends");--> statement-breakpoint
CREATE INDEX "bid_history" ON "auction_bid" USING btree ("bidder","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "one_pending_application" ON "seller_application" USING btree ("user_id") WHERE "seller_application"."decision" is null;--> statement-breakpoint
ALTER TABLE "request" ADD CONSTRAINT "request_buyer_user_id_user_id_fk" FOREIGN KEY ("buyer_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "request_account_idx" ON "request" USING btree ("buyer_user_id","created_at");--> statement-breakpoint
ALTER TABLE "stock_move" ADD CONSTRAINT "stock_move_reason" CHECK ("stock_move"."reason" in ('opening', 'added', 'adjusted', 'sold', 'voided', 'bought', 'removed', 'restored', 'counted', 'damaged', 'lost', 'auction_handoff'));
--> statement-breakpoint
-- All accounts before open registration were admitted under the invite policy.
-- Legacy sellers retain access, without acquiring a badge or auction rights.
INSERT INTO seller_access (user_id, vendor) SELECT id, true FROM "user";
--> statement-breakpoint
-- Protect every stock writer, including old carts, imports and sale voids.
CREATE FUNCTION protect_auction_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT FROM auction WHERE listing_id=OLD.id AND released IS NULL) AND NEW IS DISTINCT FROM OLD THEN
   RAISE EXCEPTION 'Reserved for auction' USING ERRCODE='23514', CONSTRAINT='reserved_for_auction';
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER guard_auction_stock BEFORE UPDATE ON listing FOR EACH ROW EXECUTE FUNCTION protect_auction_stock();
--> statement-breakpoint
CREATE FUNCTION protect_auction_store() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.suspended_at IS NOT NULL THEN
   UPDATE auction SET result='cancelled', reason='Store suspended', closed=clock_timestamp(), released=clock_timestamp()
   WHERE store_id=NEW.id AND result IS NULL;
 ELSIF (NEW.state IS DISTINCT FROM OLD.state OR NEW.selling_mode IS DISTINCT FROM OLD.selling_mode)
    AND (NEW.state<>'open' OR NEW.selling_mode<>'online')
    AND EXISTS (SELECT FROM auction WHERE store_id=NEW.id AND result IS NULL) THEN
   RAISE EXCEPTION 'Resolve live auctions first' USING ERRCODE='23514', CONSTRAINT='auction_store_open';
 END IF;
 RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER guard_auction_store BEFORE UPDATE ON store FOR EACH ROW EXECUTE FUNCTION protect_auction_store();
--> statement-breakpoint
CREATE FUNCTION protect_auction_user() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT FROM auction a JOIN store s ON a.store_id=s.id WHERE a.released IS NULL AND
   (s.owner_user_id=OLD.id OR OLD.id=(SELECT bidder FROM auction_bid b WHERE b.auction_id=a.id ORDER BY seq DESC LIMIT 1))) THEN
   RAISE EXCEPTION 'Resolve auction commitments first' USING ERRCODE='23514', CONSTRAINT='auction_commitment';
 END IF;
 RETURN OLD;
END $$;
--> statement-breakpoint
CREATE TRIGGER guard_auction_user BEFORE DELETE ON "user" FOR EACH ROW EXECUTE FUNCTION protect_auction_user();
