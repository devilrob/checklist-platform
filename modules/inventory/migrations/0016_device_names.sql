CREATE TABLE "inventory_device_names" (
	"org_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"same" boolean NOT NULL,
	"by" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_device_names_device_id_key_pk" PRIMARY KEY("device_id","key")
);
--> statement-breakpoint
ALTER TABLE "inventory_device_names" ADD CONSTRAINT "inventory_device_names_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_device_names" ADD CONSTRAINT "inventory_device_names_device_id_inventory_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."inventory_devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_device_names_same" ON "inventory_device_names" USING btree ("org_id","key") WHERE "inventory_device_names"."same";