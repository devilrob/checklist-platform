ALTER TABLE "printer_users" ADD COLUMN "loaded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "printer_users" ADD COLUMN "told_at" timestamp with time zone;--> statement-breakpoint
-- What this application emailed or put in a file before counts as done.
UPDATE "printer_users" SET "loaded_at" = "last_exported_at", "told_at" = "last_emailed_at";
