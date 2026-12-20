ALTER TABLE "request" DROP CONSTRAINT "request_status";--> statement-breakpoint
ALTER TABLE "request" ALTER COLUMN "expires_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "request" ADD COLUMN "online_order" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "request" ADD COLUMN "accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "request" ADD CONSTRAINT "request_untimed_online_only" CHECK ("request"."expires_at" is not null or ("request"."online_order" and not "request"."walk_up" and not "request"."is_test" and "request"."claim_event_id" is null));--> statement-breakpoint
ALTER TABLE "request" ADD CONSTRAINT "request_status" CHECK ("request"."status" in ('pending', 'confirmed', 'declined', 'expired', 'cancelled', 'unclaimed'));--> statement-breakpoint
-- A table request lasts at most 75 minutes. Exclude claims and tests.
-- Only still-live reservations can become indefinite.
UPDATE "request" SET online_order = true,
expires_at = CASE WHEN status='pending' AND expires_at > clock_timestamp() THEN NULL ELSE expires_at END
WHERE NOT walk_up AND NOT is_test AND claim_event_id IS NULL
AND expires_at - created_at >= interval '24 hours';--> statement-breakpoint
CREATE OR REPLACE VIEW "public"."active_hold" AS (select rl.listing_id, rl.request_id, r.store_id, rl.qty, r.expires_at from request_line rl join request r on r.id = rl.request_id where r.status = 'pending' and (r.expires_at is null or r.expires_at > now()));
