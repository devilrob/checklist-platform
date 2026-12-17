CREATE TABLE "inventory_coverage_notes" (
	"org_id" uuid NOT NULL,
	"key" text NOT NULL,
	"note" text NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_coverage_notes" ADD CONSTRAINT "inventory_coverage_notes_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_coverage_notes_key" ON "inventory_coverage_notes" USING btree ("org_id","key");