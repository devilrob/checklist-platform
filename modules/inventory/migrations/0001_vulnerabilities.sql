CREATE TABLE "inventory_finding_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"finding_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor" text NOT NULL,
	"rule" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"report_id" text,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"key" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_findings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"stable_key" text NOT NULL,
	"asset_key" text NOT NULL,
	"hostname" text NOT NULL,
	"ip" text NOT NULL,
	"oid" text NOT NULL,
	"title" text NOT NULL,
	"port" text NOT NULL,
	"protocol" text NOT NULL,
	"severity" real NOT NULL,
	"bucket" text NOT NULL,
	"cves" jsonb NOT NULL,
	"summary" text NOT NULL,
	"solution" text NOT NULL,
	"task_id" text NOT NULL,
	"first_seen" timestamp with time zone NOT NULL,
	"last_seen" timestamp with time zone NOT NULL,
	"last_report_at" timestamp with time zone NOT NULL,
	"clock_start" timestamp with time zone NOT NULL,
	"status" text NOT NULL,
	"absence_streak" integer DEFAULT 0 NOT NULL,
	"assignee_id" uuid,
	"assignee_name" text,
	"risk" jsonb,
	"evidence" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_scan_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	"task_id" text NOT NULL,
	"task_name" text NOT NULL,
	"scan_start" timestamp with time zone,
	"scan_end" timestamp with time zone NOT NULL,
	"file_name" text NOT NULL,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"hosts" jsonb NOT NULL,
	"hosts_complete" boolean NOT NULL,
	"result_count" integer NOT NULL,
	"outcome" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_finding_events" ADD CONSTRAINT "inventory_finding_events_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_finding_events" ADD CONSTRAINT "inventory_finding_events_finding_id_inventory_findings_id_fk" FOREIGN KEY ("finding_id") REFERENCES "public"."inventory_findings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_findings" ADD CONSTRAINT "inventory_findings_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_scan_reports" ADD CONSTRAINT "inventory_scan_reports_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_finding_events_key" ON "inventory_finding_events" USING btree ("org_id","key");--> statement-breakpoint
CREATE INDEX "inventory_finding_events_finding" ON "inventory_finding_events" USING btree ("finding_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_findings_key" ON "inventory_findings" USING btree ("org_id","stable_key");--> statement-breakpoint
CREATE INDEX "inventory_findings_status" ON "inventory_findings" USING btree ("org_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_scan_reports_task_end" ON "inventory_scan_reports" USING btree ("org_id","task_id","scan_end");