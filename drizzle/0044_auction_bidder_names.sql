CREATE TABLE "auction_bidder_name" (
	"auction_id" uuid NOT NULL,
	"bidder" text NOT NULL,
	"display_name" text NOT NULL,
	"name_key" text NOT NULL,
	"first_seq" integer NOT NULL,
	CONSTRAINT "auction_bidder_name_auction_id_bidder_pk" PRIMARY KEY("auction_id","bidder"),
	CONSTRAINT "auction_name_unique" UNIQUE("auction_id","name_key")
);
--> statement-breakpoint
ALTER TABLE "auction_bidder_name" ADD CONSTRAINT "auction_bidder_name_auction_id_auction_id_fk" FOREIGN KEY ("auction_id") REFERENCES "public"."auction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auction_bidder_name" ADD CONSTRAINT "auction_bidder_name_bidder_user_id_fk" FOREIGN KEY ("bidder") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;