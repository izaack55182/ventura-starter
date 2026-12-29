ALTER TABLE "verification" ADD COLUMN "attempts" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "verification" ADD COLUMN "attempts_reset_at" timestamp;