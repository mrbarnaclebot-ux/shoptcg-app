CREATE TABLE "auction_notice" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auction_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"seq" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered" timestamp with time zone,
	"retry_at" timestamp with time zone DEFAULT now() NOT NULL,
	"tries" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "auction_notice_once" UNIQUE("auction_id","user_id","kind","seq")
);
--> statement-breakpoint
CREATE TABLE "auction_preference" (
	"user_id" text PRIMARY KEY NOT NULL,
	"push" boolean DEFAULT false NOT NULL,
	"email" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bid_review" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"moderator" text,
	"reason" text NOT NULL,
	"until" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auction_award" ADD COLUMN "offer_seq" integer;--> statement-breakpoint
ALTER TABLE "auction_bid" ADD COLUMN "network" text;--> statement-breakpoint
ALTER TABLE "auction_notice" ADD CONSTRAINT "auction_notice_auction_id_auction_id_fk" FOREIGN KEY ("auction_id") REFERENCES "public"."auction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_notice" ADD CONSTRAINT "auction_notice_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_preference" ADD CONSTRAINT "auction_preference_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_review" ADD CONSTRAINT "bid_review_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bid_review" ADD CONSTRAINT "bid_review_moderator_user_id_fk" FOREIGN KEY ("moderator") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notice_inbox" ON "auction_notice" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "notice_due" ON "auction_notice" USING btree ("retry_at") WHERE "auction_notice"."delivered" is null;--> statement-breakpoint
CREATE INDEX "bid_reviews" ON "bid_review" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE OR REPLACE FUNCTION protect_auction_user() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (SELECT FROM auction a JOIN store s ON a.store_id=s.id LEFT JOIN auction_award w ON w.auction_id=a.id
 WHERE a.released IS NULL AND (s.owner_user_id=OLD.id OR OLD.id=(SELECT bidder FROM auction_bid b WHERE b.auction_id=a.id
 AND (w.seq IS NULL OR b.seq=coalesce(w.offer_seq,w.seq)) ORDER BY seq DESC LIMIT 1))) THEN
   RAISE EXCEPTION 'Resolve auction commitments first' USING ERRCODE='23514', CONSTRAINT='auction_commitment';
 END IF;
 RETURN OLD;
END $$;--> statement-breakpoint
CREATE FUNCTION auction_changed() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE lot uuid; shop uuid;
BEGIN
 IF TG_TABLE_NAME='auction' THEN lot:=NEW.id; shop:=NEW.store_id;
 ELSE lot:=NEW.auction_id; SELECT store_id INTO shop FROM auction WHERE id=lot; END IF;
 PERFORM pg_notify('live', json_build_object('s','auction-'||shop,'r','auction-'||lot,'t','auction')::text);
 RETURN NEW;
END $$;--> statement-breakpoint
CREATE TRIGGER live_auction AFTER INSERT OR UPDATE ON auction FOR EACH ROW EXECUTE FUNCTION auction_changed();--> statement-breakpoint
CREATE TRIGGER live_bid AFTER INSERT ON auction_bid FOR EACH ROW EXECUTE FUNCTION auction_changed();--> statement-breakpoint
CREATE TRIGGER live_award AFTER INSERT OR UPDATE ON auction_award FOR EACH ROW EXECUTE FUNCTION auction_changed();
