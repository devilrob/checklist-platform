ALTER TABLE "kb_articles" ADD COLUMN "ready_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "kb_feedback" ADD COLUMN "voted_at" timestamp with time zone;