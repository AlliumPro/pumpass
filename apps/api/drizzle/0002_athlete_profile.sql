CREATE TABLE "athlete_profile" (
	"user_id" text PRIMARY KEY NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"birth_date" date,
	"height_cm" integer,
	"target_weight_kg" numeric(7, 2),
	"goal" text,
	"weekly_goal" integer NOT NULL,
	"training_since" integer,
	"about" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "athlete_profile" ADD CONSTRAINT "athlete_profile_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;