CREATE TABLE "inventory_report_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	"file_name" text DEFAULT '' NOT NULL,
	"content" "bytea",
	"devices" integer DEFAULT 0 NOT NULL,
	"findings" integer DEFAULT 0 NOT NULL,
	"uploads" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text DEFAULT '' NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"mail" jsonb DEFAULT '{"state":"none","at":"","to":[],"reason":""}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_report_runs" ADD CONSTRAINT "inventory_report_runs_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_report_runs_org" ON "inventory_report_runs" USING btree ("org_id","created_at");