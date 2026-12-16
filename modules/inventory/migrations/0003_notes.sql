CREATE TABLE "inventory_note_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"note_key" text NOT NULL,
	"revision" integer NOT NULL,
	"status" text NOT NULL,
	"note" text NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"superseded_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inventory_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"note_key" text NOT NULL,
	"asset_key" text NOT NULL,
	"device" text NOT NULL,
	"problem" text NOT NULL,
	"status" text NOT NULL,
	"note" text NOT NULL,
	"updated_by" text NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inventory_note_revisions" ADD CONSTRAINT "inventory_note_revisions_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_notes" ADD CONSTRAINT "inventory_notes_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_note_revisions_key" ON "inventory_note_revisions" USING btree ("org_id","note_key","revision");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_notes_key" ON "inventory_notes" USING btree ("org_id","note_key");