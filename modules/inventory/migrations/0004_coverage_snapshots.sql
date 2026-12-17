CREATE TABLE "inventory_coverage_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"report_id" uuid,
	"total" integer NOT NULL,
	"covered" integer NOT NULL,
	"by_scope" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_coverage_snapshots" ADD CONSTRAINT "inventory_coverage_snapshots_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_coverage_snapshots_report" ON "inventory_coverage_snapshots" USING btree ("org_id","report_id");--> statement-breakpoint
CREATE INDEX "inventory_coverage_snapshots_at" ON "inventory_coverage_snapshots" USING btree ("org_id","at");