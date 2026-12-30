CREATE TABLE "inventory_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"sha256" text NOT NULL,
	"size" integer NOT NULL,
	"content" "bytea" NOT NULL,
	"uploaded_by" text NOT NULL,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_papers" ALTER COLUMN "url" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_papers" ADD COLUMN "name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_papers" ADD COLUMN "file_id" uuid;--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD COLUMN "part_of" uuid;--> statement-breakpoint
ALTER TABLE "inventory_files" ADD CONSTRAINT "inventory_files_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_files_content" ON "inventory_files" USING btree ("org_id","sha256");--> statement-breakpoint
ALTER TABLE "inventory_papers" ADD CONSTRAINT "inventory_papers_file_id_inventory_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."inventory_files"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_devices" ADD CONSTRAINT "inventory_devices_part_of_inventory_devices_id_fk" FOREIGN KEY ("part_of") REFERENCES "public"."inventory_devices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inventory_papers_file" ON "inventory_papers" USING btree ("file_id");--> statement-breakpoint
ALTER TABLE "inventory_papers" ADD CONSTRAINT "inventory_papers_one" CHECK (("inventory_papers"."url" is null) <> ("inventory_papers"."file_id" is null));