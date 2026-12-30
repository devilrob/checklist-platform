CREATE TABLE "inventory_values" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"list" text NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD COLUMN "person_id" uuid;--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD COLUMN "values" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_values" ADD CONSTRAINT "inventory_values_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_people" ADD CONSTRAINT "inventory_people_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_values_value" ON "inventory_values" USING btree ("org_id","list",lower("value"));--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_people_who" ON "inventory_people" USING btree ("org_id",lower("name"),lower("email"));--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD CONSTRAINT "inventory_devices_person_id_inventory_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."inventory_people"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_device_events_request" ON "inventory_device_events" USING btree ("org_id","request_id");