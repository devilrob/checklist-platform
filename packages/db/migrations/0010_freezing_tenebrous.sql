CREATE TABLE "directory_links" (
	"group_id" uuid NOT NULL,
	"dn" text NOT NULL,
	"org_id" uuid NOT NULL,
	CONSTRAINT "directory_links_group_id_dn_pk" PRIMARY KEY("group_id","dn")
);
--> statement-breakpoint
CREATE TABLE "organization_images" (
	"org_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"content" "bytea" NOT NULL,
	"type" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_images_org_id_kind_pk" PRIMARY KEY("org_id","kind")
);
--> statement-breakpoint
ALTER TABLE "directory_links" ADD CONSTRAINT "directory_links_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "directory_links" ADD CONSTRAINT "directory_links_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organization_images" ADD CONSTRAINT "organization_images_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "directory_links_org" ON "directory_links" USING btree ("org_id");--> statement-breakpoint
INSERT INTO "organization_images" ("org_id", "kind", "content", "type", "updated_at")
  SELECT "id", 'logo', "logo", "logo_type", coalesce("logo_updated_at", now()) FROM "organizations" WHERE "logo" IS NOT NULL AND "logo_type" IS NOT NULL;--> statement-breakpoint
INSERT INTO "directory_links" ("group_id", "dn", "org_id")
  SELECT "id", "directory_group", "org_id" FROM "groups" WHERE "directory_group" IS NOT NULL AND "directory_group" <> '';
