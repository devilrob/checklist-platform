CREATE TABLE "printer_departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"site_id" uuid,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "printer_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"site_id" uuid,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"department_id" uuid NOT NULL,
	"domain" text NOT NULL,
	"username" text NOT NULL,
	"pin_hash" text NOT NULL,
	"status" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_emailed_at" timestamp with time zone,
	"last_exported_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"v7_id" integer,
	"imported_version" integer,
	"deleted_at" timestamp with time zone,
	"deleted_by" text
);
--> statement-breakpoint
CREATE TABLE "printer_sends" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text NOT NULL,
	"error" text DEFAULT '' NOT NULL,
	"requested_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "printer_departments" ADD CONSTRAINT "printer_departments_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "printer_departments" ADD CONSTRAINT "printer_departments_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "printer_users" ADD CONSTRAINT "printer_users_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "printer_users" ADD CONSTRAINT "printer_users_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "printer_users" ADD CONSTRAINT "printer_users_department_id_printer_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."printer_departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "printer_sends" ADD CONSTRAINT "printer_sends_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "printer_sends" ADD CONSTRAINT "printer_sends_user_id_printer_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."printer_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "printer_departments_name" ON "printer_departments" USING btree ("org_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "printer_users_email" ON "printer_users" USING btree ("org_id",lower("email")) WHERE "printer_users"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "printer_users_username" ON "printer_users" USING btree ("org_id","domain","username") WHERE "printer_users"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "printer_users_pin" ON "printer_users" USING btree ("org_id","pin_hash") WHERE "printer_users"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "printer_users_v7" ON "printer_users" USING btree ("org_id","v7_id");--> statement-breakpoint
CREATE UNIQUE INDEX "printer_sends_pending" ON "printer_sends" USING btree ("user_id") WHERE "printer_sends"."status" in ('queued', 'sending');--> statement-breakpoint
CREATE INDEX "printer_sends_batch" ON "printer_sends" USING btree ("org_id","batch_id");