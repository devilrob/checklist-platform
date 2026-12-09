CREATE TABLE "network_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"requested_by" text,
	"network" jsonb NOT NULL,
	"power" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "network_inventory" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"devices" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "network_checks" ADD CONSTRAINT "network_checks_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "network_inventory" ADD CONSTRAINT "network_inventory_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "network_checks_when" ON "network_checks" USING btree ("org_id","at");