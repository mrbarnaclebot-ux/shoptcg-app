CREATE TABLE "vendor_identity" (
	"application_id" uuid PRIMARY KEY NOT NULL,
	"instagram" text NOT NULL,
	"front" text NOT NULL,
	"back" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vendor_identity" ADD CONSTRAINT "vendor_identity_application_id_seller_application_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."seller_application"("id") ON DELETE cascade ON UPDATE no action;

--> statement-breakpoint
-- Previously reviewed sellers retain access and may also publish auctions.
UPDATE "seller_access" SET "vendor" = true, "auctioneer" = true
WHERE "reviewed" = true AND ("vendor" = true OR "auctioneer" = true);
