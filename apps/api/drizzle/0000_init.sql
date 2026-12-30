CREATE TYPE "public"."photo_kind" AS ENUM('progress', 'inbody', 'other');--> statement-breakpoint
CREATE TYPE "public"."muscle_group" AS ENUM('chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'hips', 'calves', 'abs', 'cardio');--> statement-breakpoint
CREATE TYPE "public"."set_side" AS ENUM('each', 'left', 'right');--> statement-breakpoint
CREATE TYPE "public"."weight_unit" AS ENUM('kg', 'lbs');--> statement-breakpoint
CREATE TYPE "public"."workout_status" AS ENUM('draft', 'done');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"telegram_id" text,
	"name_edited" boolean DEFAULT false NOT NULL,
	"image_edited" boolean DEFAULT false NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email"),
	CONSTRAINT "user_telegramId_unique" UNIQUE("telegram_id")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "body_measurement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"date_approximate" boolean DEFAULT false NOT NULL,
	"weight_kg" numeric(7, 2),
	"biceps_right" numeric(7, 2),
	"biceps_left" numeric(7, 2),
	"forearm_right" numeric(7, 2),
	"forearm_left" numeric(7, 2),
	"wrist_right" numeric(7, 2),
	"wrist_left" numeric(7, 2),
	"waist" numeric(7, 2),
	"quad_right" numeric(7, 2),
	"quad_left" numeric(7, 2),
	"calf_right" numeric(7, 2),
	"calf_left" numeric(7, 2),
	"chest" numeric(7, 2),
	"back" numeric(7, 2),
	"shoulders" numeric(7, 2),
	"glutes" numeric(7, 2),
	"note" text,
	"source_message_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "body_measurement_userId_sourceMessageId_unique" UNIQUE("user_id","source_message_id")
);
--> statement-breakpoint
CREATE TABLE "inbody_scan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"photo_id" uuid,
	"date" date NOT NULL,
	"weight_kg" numeric(7, 2),
	"muscle_kg" numeric(7, 2),
	"fat_kg" numeric(7, 2),
	"fat_percent" numeric(7, 2),
	"bmi" numeric(7, 2),
	"visceral_fat" numeric(7, 2),
	"basal_metabolic_rate" integer,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"blob_path" text NOT NULL,
	"content_type" text NOT NULL,
	"kind" "photo_kind" DEFAULT 'progress' NOT NULL,
	"taken_on" date NOT NULL,
	"date_approximate" boolean DEFAULT false NOT NULL,
	"note" text,
	"source_message_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photo_blobPath_unique" UNIQUE("blob_path"),
	CONSTRAINT "photo_userId_sourceMessageId_unique" UNIQUE("user_id","source_message_id")
);
--> statement-breakpoint
CREATE TABLE "exercise" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"name" text NOT NULL,
	"name_key" text NOT NULL,
	"muscle_group" "muscle_group" NOT NULL,
	CONSTRAINT "exercise_userId_nameKey_unique" UNIQUE NULLS NOT DISTINCT("user_id","name_key")
);
--> statement-breakpoint
CREATE TABLE "exercise_alias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"exercise_id" uuid NOT NULL,
	"alias_key" text NOT NULL,
	CONSTRAINT "exercise_alias_userId_aliasKey_unique" UNIQUE NULLS NOT DISTINCT("user_id","alias_key")
);
--> statement-breakpoint
CREATE TABLE "workout_type" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "workout_type_userId_slug_unique" UNIQUE NULLS NOT DISTINCT("user_id","slug")
);
--> statement-breakpoint
CREATE TABLE "gym" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "gym_userId_name_unique" UNIQUE("user_id","name"),
	CONSTRAINT "gym_id_userId_unique" UNIQUE("id","user_id")
);
--> statement-breakpoint
CREATE TABLE "workout" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"date" date NOT NULL,
	"type_id" uuid NOT NULL,
	"gym_id" uuid,
	"status" "workout_status" DEFAULT 'draft' NOT NULL,
	"title" text,
	"note" text,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"source_message_id" integer,
	"source_text" text,
	"review_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workout_userId_sourceMessageId_unique" UNIQUE("user_id","source_message_id")
);
--> statement-breakpoint
CREATE TABLE "workout_exercise" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workout_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"skipped" boolean DEFAULT false NOT NULL,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "workout_set" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workout_exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"weight" numeric(7, 2),
	"unit" "weight_unit" DEFAULT 'kg' NOT NULL,
	"extra_weight" numeric(7, 2),
	"extra_unit" "weight_unit",
	"weight_kg" numeric(7, 2) GENERATED ALWAYS AS (case when weight is null and extra_weight is null then null else round(
        coalesce(weight, 0) * case when unit = 'lbs' then 0.45359237 else 1 end
        + coalesce(extra_weight, 0) * case when extra_unit = 'lbs' then 0.45359237 else 1 end,
      2) end) STORED,
	"reps" numeric(7, 2),
	"duration_sec" integer,
	"side" "set_side",
	"warmup" boolean DEFAULT false NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"note" text,
	CONSTRAINT "workout_set_not_negative" CHECK (weight >= 0 and extra_weight >= 0 and reps >= 0 and duration_sec >= 0),
	CONSTRAINT "workout_set_extra_unit" CHECK ((extra_weight is null) = (extra_unit is null))
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "body_measurement" ADD CONSTRAINT "body_measurement_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbody_scan" ADD CONSTRAINT "inbody_scan_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbody_scan" ADD CONSTRAINT "inbody_scan_photo_id_photo_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photo"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "photo_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise" ADD CONSTRAINT "exercise_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_alias" ADD CONSTRAINT "exercise_alias_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exercise_alias" ADD CONSTRAINT "exercise_alias_exercise_id_exercise_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercise"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_type" ADD CONSTRAINT "workout_type_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gym" ADD CONSTRAINT "gym_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout" ADD CONSTRAINT "workout_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout" ADD CONSTRAINT "workout_type_id_workout_type_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."workout_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout" ADD CONSTRAINT "workout_gym_id_user_id_gym_id_user_id_fk" FOREIGN KEY ("gym_id","user_id") REFERENCES "public"."gym"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercise" ADD CONSTRAINT "workout_exercise_workout_id_workout_id_fk" FOREIGN KEY ("workout_id") REFERENCES "public"."workout"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_exercise" ADD CONSTRAINT "workout_exercise_exercise_id_exercise_id_fk" FOREIGN KEY ("exercise_id") REFERENCES "public"."exercise"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workout_set" ADD CONSTRAINT "workout_set_workout_exercise_id_workout_exercise_id_fk" FOREIGN KEY ("workout_exercise_id") REFERENCES "public"."workout_exercise"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_index" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_index" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_index" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "body_measurement_user_id_date_index" ON "body_measurement" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "inbody_scan_user_id_date_index" ON "inbody_scan" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "photo_user_id_taken_on_index" ON "photo" USING btree ("user_id","taken_on");--> statement-breakpoint
CREATE INDEX "exercise_alias_exercise_id_index" ON "exercise_alias" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "workout_user_id_date_index" ON "workout" USING btree ("user_id","date");--> statement-breakpoint
CREATE INDEX "workout_user_id_type_id_date_index" ON "workout" USING btree ("user_id","type_id","date");--> statement-breakpoint
CREATE INDEX "workout_exercise_workout_id_index" ON "workout_exercise" USING btree ("workout_id");--> statement-breakpoint
CREATE INDEX "workout_exercise_exercise_id_index" ON "workout_exercise" USING btree ("exercise_id");--> statement-breakpoint
CREATE INDEX "workout_set_workout_exercise_id_index" ON "workout_set" USING btree ("workout_exercise_id");