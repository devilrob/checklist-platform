CREATE TABLE "inventory_device_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"changes" jsonb NOT NULL,
	"request_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_papers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"url" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"tag" text NOT NULL,
	"serial" text NOT NULL,
	"maker" text NOT NULL,
	"model" text NOT NULL,
	"state" text NOT NULL,
	"place" text NOT NULL,
	"owner" text NOT NULL,
	"category" text NOT NULL,
	"bought_on" date,
	"warranty_years" integer,
	"notice_days" integer,
	"ips" jsonb NOT NULL,
	"note" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_device_events" ADD CONSTRAINT "inventory_device_events_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_device_events" ADD CONSTRAINT "inventory_device_events_device_id_inventory_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."inventory_devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_papers" ADD CONSTRAINT "inventory_papers_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_papers" ADD CONSTRAINT "inventory_papers_device_id_inventory_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."inventory_devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD CONSTRAINT "inventory_devices_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_device_events_device" ON "inventory_device_events" USING btree ("device_id","at");--> statement-breakpoint
CREATE INDEX "inventory_papers_device" ON "inventory_papers" USING btree ("device_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_devices_key" ON "inventory_devices" USING btree ("org_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_devices_tag" ON "inventory_devices" USING btree ("org_id",lower("tag")) WHERE "inventory_devices"."tag" <> '';