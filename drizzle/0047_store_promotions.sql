ALTER TABLE "store" ADD COLUMN "promotion_pct" integer;--> statement-breakpoint
ALTER TABLE "store" ADD COLUMN "promotion_ends" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "store" ADD COLUMN "promotion_paused" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "request_line" ADD COLUMN "promotion_pct" integer;--> statement-breakpoint
ALTER TABLE "store" ADD CONSTRAINT "store_promotion_valid" CHECK (("store"."promotion_pct" is null and "store"."promotion_ends" is null and not "store"."promotion_paused") or ("store"."promotion_pct" is not null and "store"."promotion_pct" between 1 and 90 and "store"."promotion_ends" is not null));