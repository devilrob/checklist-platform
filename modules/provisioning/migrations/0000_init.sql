CREATE TABLE "provisioning_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"org_id" uuid NOT NULL,
	"status" text NOT NULL,
	"sam" text NOT NULL,
	"upn" text NOT NULL,
	"display_name" text NOT NULL,
	"dn" text DEFAULT '' NOT NULL,
	"simulated" boolean NOT NULL,
	"actor" text NOT NULL,
	"template_sam" text,
	"plan" jsonb NOT NULL,
	"plan_version" text NOT NULL,
	"request_hash" text NOT NULL,
	"groups" jsonb NOT NULL,
	"message" text,
	"imported" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provisioning_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"request_id" uuid NOT NULL,
	"graph_id" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"error" text,
	"next_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "provisioning_requests" ADD CONSTRAINT "provisioning_requests_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_tasks" ADD CONSTRAINT "provisioning_tasks_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_tasks" ADD CONSTRAINT "provisioning_tasks_request_id_provisioning_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."provisioning_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "provisioning_requests_live_sam" ON "provisioning_requests" USING btree ("org_id",lower("sam")) WHERE "provisioning_requests"."simulated" = false and "provisioning_requests"."status" <> 'failed';--> statement-breakpoint
CREATE INDEX "provisioning_requests_recent" ON "provisioning_requests" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "provisioning_tasks_once" ON "provisioning_tasks" USING btree ("request_id","graph_id");--> statement-breakpoint
CREATE INDEX "provisioning_tasks_due" ON "provisioning_tasks" USING btree ("org_id","status","next_at");