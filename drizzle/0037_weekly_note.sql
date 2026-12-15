CREATE TABLE "weekly_note" (
	"store_id" uuid NOT NULL,
	"week_start" date NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weekly_note_store_id_week_start_pk" PRIMARY KEY("store_id","week_start")
);
--> statement-breakpoint
ALTER TABLE "weekly_note" ADD CONSTRAINT "weekly_note_store_id_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."store"("id") ON DELETE cascade ON UPDATE no action;