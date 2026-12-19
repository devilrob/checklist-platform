CREATE TABLE "update_history" (
	"id" text PRIMARY KEY NOT NULL,
	"requested_by" text NOT NULL,
	"from_version" text,
	"to_version" text,
	"state" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE INDEX "update_history_started" ON "update_history" USING btree ("started_at");