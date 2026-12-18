ALTER TABLE "groups" ADD COLUMN "directory_group" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "directory" boolean DEFAULT false NOT NULL;