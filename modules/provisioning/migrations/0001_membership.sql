CREATE TABLE "provisioning_changes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"org_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"actor" text NOT NULL,
	"identity" text NOT NULL,
	"source" text NOT NULL,
	"action" text NOT NULL,
	"resource_id" text NOT NULL,
	"resource_name" text NOT NULL,
	"reason" text NOT NULL,
	"status" text NOT NULL,
	"message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "provisioning_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"key" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "provisioning_changes" ADD CONSTRAINT "provisioning_changes_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_reviews" ADD CONSTRAINT "provisioning_reviews_org_id_organizations_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "provisioning_changes_recent" ON "provisioning_changes" USING btree ("org_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "provisioning_reviews_key" ON "provisioning_reviews" USING btree ("org_id","key");