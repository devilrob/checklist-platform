ALTER TABLE "inventory_coverage_snapshots" ADD COLUMN "uncovered" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_coverage_snapshots" ADD COLUMN "health" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "inventory_scan_reports" ADD COLUMN "severity" jsonb DEFAULT '{}'::jsonb NOT NULL;