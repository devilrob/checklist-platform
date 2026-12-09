CREATE TABLE "inspections_closets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"site_id" uuid,
	"code" text NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"floor" text DEFAULT '' NOT NULL,
	"days" integer[] DEFAULT '{}'::integer[] NOT NULL,
	"priority" integer DEFAULT 100 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspections_drafts" (
	"closet_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"answers" jsonb NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"file_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inspections_drafts_closet_id_user_id_pk" PRIMARY KEY("closet_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "inspections_field_values" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"field_id" uuid NOT NULL,
	"org_id" uuid NOT NULL,
	"label" text NOT NULL,
	"color" text DEFAULT '' NOT NULL,
	"min" double precision,
	"max" double precision,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspections_fields" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"name" text NOT NULL,
	"reading" text,
	"required" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspections_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"inspection_id" uuid,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"content" "bytea" NOT NULL,
	"uploaded_by" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspections_inspections" (
	"id" uuid PRIMARY KEY NOT NULL,
	"org_id" uuid NOT NULL,
	"site_id" uuid,
	"closet_id" uuid,
	"closet_code" text NOT NULL,
	"closet_location" text DEFAULT '' NOT NULL,
	"closet_floor" text DEFAULT '' NOT NULL,
	"submitted_by" text NOT NULL,
	"inspector" text NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"local_date" date NOT NULL,
	"answers" jsonb NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"environment" jsonb,
	"request_hash" text NOT NULL,
	"report_status" text DEFAULT 'pending' NOT NULL,
	"report_error" text,
	"report_attempted_at" timestamp with time zone,
	"email_status" text DEFAULT 'pending' NOT NULL,
	"email_error" text,
	"emailed_at" timestamp with time zone,
	"pdf_file_id" uuid,
	"zip_file_id" uuid,
	"imported" boolean DEFAULT false NOT NULL,
	"search_text" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspections_notices" (
	"local_date" date NOT NULL,
	"org_id" uuid NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inspections_notices_org_id_local_date_pk" PRIMARY KEY("org_id","local_date")
);
--> statement-breakpoint
ALTER TABLE "inspections_closets" ADD CONSTRAINT "inspections_closets_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_closets" ADD CONSTRAINT "inspections_closets_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_drafts" ADD CONSTRAINT "inspections_drafts_closet_id_inspections_closets_id_fk" FOREIGN KEY ("closet_id") REFERENCES "public"."inspections_closets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_drafts" ADD CONSTRAINT "inspections_drafts_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_field_values" ADD CONSTRAINT "inspections_field_values_field_id_inspections_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."inspections_fields"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_field_values" ADD CONSTRAINT "inspections_field_values_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_fields" ADD CONSTRAINT "inspections_fields_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_files" ADD CONSTRAINT "inspections_files_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_files" ADD CONSTRAINT "inspections_files_inspection_id_inspections_inspections_id_fk" FOREIGN KEY ("inspection_id") REFERENCES "public"."inspections_inspections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_inspections" ADD CONSTRAINT "inspections_inspections_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_inspections" ADD CONSTRAINT "inspections_inspections_site_id_sites_id_fk" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_inspections" ADD CONSTRAINT "inspections_inspections_closet_id_inspections_closets_id_fk" FOREIGN KEY ("closet_id") REFERENCES "public"."inspections_closets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inspections_notices" ADD CONSTRAINT "inspections_notices_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inspections_closets_code" ON "inspections_closets" USING btree ("org_id",lower("code"));--> statement-breakpoint
CREATE UNIQUE INDEX "inspections_fields_name" ON "inspections_fields" USING btree ("org_id",lower("name"));--> statement-breakpoint
CREATE INDEX "inspections_files_inspection" ON "inspections_files" USING btree ("org_id","inspection_id");--> statement-breakpoint
CREATE INDEX "inspections_inspections_org" ON "inspections_inspections" USING btree ("org_id","at");--> statement-breakpoint
CREATE INDEX "inspections_inspections_closet" ON "inspections_inspections" USING btree ("org_id","closet_id","local_date");