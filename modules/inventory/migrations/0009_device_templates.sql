CREATE TABLE "inventory_fields" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"options" jsonb NOT NULL,
	"personal" boolean NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"icon" text NOT NULL,
	"kind" text NOT NULL,
	"in_report" boolean NOT NULL,
	"systems" jsonb NOT NULL,
	"other_systems" jsonb,
	"mdr_either" boolean NOT NULL,
	"when_known" boolean NOT NULL,
	"fields" jsonb NOT NULL,
	"tools" jsonb NOT NULL,
	"norms" jsonb NOT NULL,
	"pending" jsonb,
	"archived" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD COLUMN "template_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_fields" ADD CONSTRAINT "inventory_fields_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_templates" ADD CONSTRAINT "inventory_templates_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_fields_name" ON "inventory_fields" USING btree ("org_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_templates_name" ON "inventory_templates" USING btree ("org_id",lower("name"));--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD CONSTRAINT "inventory_devices_template_id_inventory_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."inventory_templates"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_devices_template" ON "inventory_devices" USING btree ("template_id");--> statement-breakpoint
ALTER TABLE "inventory_devices" DROP COLUMN "kind";