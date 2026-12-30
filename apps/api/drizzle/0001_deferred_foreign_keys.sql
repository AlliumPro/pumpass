-- Удаление пользователя каскадом убирает и тренировки, и его упражнения, типы и залы.
-- Без отложенной проверки Postgres может удалить справочник раньше тренировок и отменить всё.
ALTER TABLE "workout_exercise" ALTER CONSTRAINT "workout_exercise_exercise_id_exercise_id_fk" DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "workout" ALTER CONSTRAINT "workout_type_id_workout_type_id_fk" DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "workout" ALTER CONSTRAINT "workout_gym_id_user_id_gym_id_user_id_fk" DEFERRABLE INITIALLY DEFERRED;
