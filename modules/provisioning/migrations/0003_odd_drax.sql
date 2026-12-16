DROP INDEX "provisioning_tasks_once";--> statement-breakpoint
ALTER TABLE "provisioning_tasks" ADD COLUMN "permission" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "provisioning_tasks_once" ON "provisioning_tasks" USING btree ("request_id","graph_id","permission");