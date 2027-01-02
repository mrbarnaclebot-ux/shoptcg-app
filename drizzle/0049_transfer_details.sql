ALTER TABLE "request" ADD COLUMN "transfer_details" text;
--> statement-breakpoint
-- Older orders have no historical copy. Freeze the current instructions only
-- for transfers still awaiting payment when this migration runs.
UPDATE "request" AS r SET transfer_details = s.bank_details
FROM store AS s
WHERE r.store_id = s.id AND r.pay_with = 'transfer' AND r.status = 'pending'
  AND (r.expires_at IS NULL OR r.expires_at > now());
