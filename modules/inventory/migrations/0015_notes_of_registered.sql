-- A registered device is never missing from Location Logic, so the notes already written for one keep answering to its gaps without it.
-- The note there was stays, as when a device is registered (`carryNotes`).
INSERT INTO "inventory_notes" ("org_id", "note_key", "asset_key", "device", "problem", "status", "note", "updated_by", "updated_at")
SELECT n."org_id", regexp_replace(n."note_key", '\|LL(?=\||$)', ''), n."asset_key", n."device", array_to_string(array_remove(string_to_array(n."problem", ', '), 'LL'), ', '), n."status", n."note", n."updated_by", n."updated_at"
FROM "inventory_notes" n
JOIN "inventory_devices" d ON d."org_id" = n."org_id" AND d."key" = n."asset_key"
WHERE n."problem" <> 'LL' AND 'LL' = ANY(string_to_array(n."problem", ', '))
ON CONFLICT ("org_id", "note_key") DO NOTHING;
