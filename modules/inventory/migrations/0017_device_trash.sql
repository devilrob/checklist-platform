DROP INDEX "inventory_devices_key";--> statement-breakpoint
DROP INDEX "inventory_devices_tag";--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD COLUMN "deleted_by" text;--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD COLUMN "deleted_note" text;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_devices_key" ON "inventory_devices" USING btree ("org_id","key") WHERE "inventory_devices"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_devices_tag" ON "inventory_devices" USING btree ("org_id",lower("tag")) WHERE "inventory_devices"."tag" <> '' and "inventory_devices"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD CONSTRAINT "inventory_devices_trash" CHECK ("inventory_devices"."deleted_at" is null or (coalesce("inventory_devices"."deleted_by", '') <> '' and coalesce("inventory_devices"."deleted_note", '') <> ''));