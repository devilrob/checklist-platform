CREATE TABLE "provisioning_mailbox_cache" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"status" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"synced_at" timestamp with time zone,
	"error" text,
	"data" jsonb
);
--> statement-breakpoint
ALTER TABLE "provisioning_mailbox_cache" ADD CONSTRAINT "provisioning_mailbox_cache_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;