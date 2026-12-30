CREATE TABLE "inventory_device_facts" (
	"org_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"source" text NOT NULL,
	"ref" text NOT NULL,
	"data" jsonb NOT NULL,
	"read_at" timestamp with time zone,
	"tried_at" timestamp with time zone NOT NULL,
	CONSTRAINT "inventory_device_facts_device_id_source_pk" PRIMARY KEY("device_id","source")
);
--> statement-breakpoint
ALTER TABLE "inventory_device_facts" ADD CONSTRAINT "inventory_device_facts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_device_facts" ADD CONSTRAINT "inventory_device_facts_device_id_inventory_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."inventory_devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_device_facts_org" ON "inventory_device_facts" USING btree ("org_id");