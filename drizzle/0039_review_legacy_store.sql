-- One-time owner-confirmed review of an existing vendor. Check the slug
-- and a fingerprint of the verified email together, without publishing
-- the address. Never create a grant, approve an application or add auction rights.
UPDATE seller_access AS g
SET reviewed = true
FROM store AS s JOIN "user" AS u ON u.id = s.owner_user_id
WHERE g.user_id = u.id AND g.vendor AND NOT g.reviewed
  AND s.slug = 'uzitcg' AND s.suspended_at IS NULL AND u.email_verified
  AND encode(sha256(convert_to(s.slug || ':' || lower(u.email), 'UTF8')), 'hex')
    = '6c481f67c054adbc8ef42348b7068e82fdfe8318a665f2e86dda799b8669beb5'
  AND NOT EXISTS (SELECT FROM seller_application WHERE user_id = u.id AND decision IS NULL);
