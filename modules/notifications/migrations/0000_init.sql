CREATE TABLE "notifications_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"incident_id" uuid,
	"update_id" uuid,
	"kind" text NOT NULL,
	"to_list" text[] DEFAULT '{}'::text[] NOT NULL,
	"cc_list" text[] DEFAULT '{}'::text[] NOT NULL,
	"bcc_list" text[] DEFAULT '{}'::text[] NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"html" text,
	"message_id" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"error" text,
	"rejected" text[] DEFAULT '{}'::text[] NOT NULL,
	"due_at" timestamp with time zone DEFAULT now() NOT NULL,
	"scheduled" boolean DEFAULT false NOT NULL,
	"attempted_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications_incidents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"org_id" uuid NOT NULL,
	"number" text NOT NULL,
	"type" text NOT NULL,
	"status" text NOT NULL,
	"fields" jsonb NOT NULL,
	"to_list" text[] DEFAULT '{}'::text[] NOT NULL,
	"cc_list" text[] DEFAULT '{}'::text[] NOT NULL,
	"bcc_list" text[] DEFAULT '{}'::text[] NOT NULL,
	"template_id" uuid,
	"template_name" text NOT NULL,
	"template_subject" text NOT NULL,
	"template_html" text NOT NULL,
	"public_token" text,
	"link_revoked_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"archived_by" text,
	"archive_reason" text,
	"created_by" text NOT NULL,
	"created_by_name" text NOT NULL,
	"request_hash" text NOT NULL,
	"imported" boolean DEFAULT false NOT NULL,
	"search_text" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"subject" text NOT NULL,
	"html" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications_updates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incident_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"visibility" text NOT NULL,
	"text" text NOT NULL,
	"status" text,
	"author_name" text NOT NULL,
	"author_email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"email_id" uuid
);
--> statement-breakpoint
ALTER TABLE "notifications_emails" ADD CONSTRAINT "notifications_emails_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications_emails" ADD CONSTRAINT "notifications_emails_incident_id_notifications_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."notifications_incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications_incidents" ADD CONSTRAINT "notifications_incidents_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications_incidents" ADD CONSTRAINT "notifications_incidents_template_id_notifications_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."notifications_templates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications_templates" ADD CONSTRAINT "notifications_templates_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications_updates" ADD CONSTRAINT "notifications_updates_incident_id_notifications_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."notifications_incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications_updates" ADD CONSTRAINT "notifications_updates_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_emails_incident" ON "notifications_emails" USING btree ("incident_id","created_at");--> statement-breakpoint
CREATE INDEX "notifications_emails_waiting" ON "notifications_emails" USING btree ("status","due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_incidents_number" ON "notifications_incidents" USING btree ("org_id",lower("number"));--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_incidents_token" ON "notifications_incidents" USING btree ("public_token") WHERE "notifications_incidents"."public_token" is not null;--> statement-breakpoint
CREATE INDEX "notifications_incidents_created" ON "notifications_incidents" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_templates_default" ON "notifications_templates" USING btree ("org_id","type") WHERE "notifications_templates"."is_default";--> statement-breakpoint
CREATE INDEX "notifications_updates_incident" ON "notifications_updates" USING btree ("incident_id","created_at");