-- Each unreleased lot reserves one copy, including through handoff and offers.
DROP INDEX "auction_reservation";
--> statement-breakpoint
CREATE INDEX "auction_reservation" ON "auction" ("listing_id") WHERE released IS NULL;
--> statement-breakpoint
CREATE FUNCTION auction_units(item uuid) RETURNS integer LANGUAGE sql STABLE AS $$
  SELECT count(*)::integer FROM auction WHERE listing_id = item AND released IS NULL
$$;
--> statement-breakpoint
CREATE FUNCTION check_auction_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  stock integer;
  held integer;
BEGIN
  SELECT qty INTO stock FROM listing
    WHERE id = NEW.listing_id AND store_id = NEW.store_id AND active AND removed_at IS NULL FOR UPDATE;
  SELECT coalesce(sum(qty), 0) INTO held FROM active_hold WHERE listing_id = NEW.listing_id;
  IF stock IS NULL OR stock <= held + auction_units(NEW.listing_id) THEN
    RAISE EXCEPTION 'No unreserved copy' USING ERRCODE='23514', CONSTRAINT='auction_capacity';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER auction_capacity BEFORE INSERT ON auction
  FOR EACH ROW WHEN (NEW.released IS NULL) EXECUTE FUNCTION check_auction_capacity();
--> statement-breakpoint
-- Preserve the original listing identity and protect every other commitment.
CREATE OR REPLACE FUNCTION protect_auction_stock() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  lots integer := auction_units(OLD.id);
BEGIN
  IF lots > 0 AND (
    (to_jsonb(NEW) - ARRAY['qty','updated_at','override_price']) IS DISTINCT FROM
    (to_jsonb(OLD) - ARRAY['qty','updated_at','override_price'])
    OR NEW.qty < lots + (SELECT coalesce(sum(qty),0) FROM active_hold WHERE listing_id=OLD.id)
  ) THEN
    RAISE EXCEPTION 'Reserved for auction' USING ERRCODE='23514', CONSTRAINT='reserved_for_auction';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION request_line_capacity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  stock integer;
  held integer;
BEGIN
  SELECT qty INTO stock FROM listing WHERE id = NEW.listing_id FOR UPDATE;
  SELECT coalesce(sum(qty), 0) INTO held FROM active_hold
    WHERE listing_id = NEW.listing_id AND (TG_OP = 'INSERT' OR request_id <> NEW.request_id);
  IF NEW.qty > coalesce(stock, 0) - held - auction_units(NEW.listing_id) THEN
    RAISE EXCEPTION 'hold_exceeds_stock' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER request_line_growth BEFORE UPDATE OF qty ON request_line
  FOR EACH ROW WHEN (NEW.qty > OLD.qty) EXECUTE FUNCTION request_line_capacity();
