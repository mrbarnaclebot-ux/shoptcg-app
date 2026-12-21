CREATE TABLE "collector_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"display_name" text NOT NULL,
	"photo" text,
	"legacy_label" text,
	CONSTRAINT "collector_profile_username_unique" UNIQUE("username"),
	CONSTRAINT "collector_handle" CHECK ("collector_profile"."username" ~ '^[a-z][a-z0-9_]{2,23}$'),
	CONSTRAINT "collector_display_name" CHECK (length(trim("collector_profile"."display_name")) between 2 and 32)
);
--> statement-breakpoint
ALTER TABLE "collector_profile" ADD CONSTRAINT "collector_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;