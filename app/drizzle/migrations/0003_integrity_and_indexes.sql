ALTER TABLE "role-user" DROP CONSTRAINT "role-user_user_id_users_id_fk";
--> statement-breakpoint
DROP INDEX "role_permission_role_id_index";--> statement-breakpoint
DROP INDEX "role_user_user_id_foreign";--> statement-breakpoint
DROP INDEX "email";--> statement-breakpoint
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_permission_id_pk" PRIMARY KEY("role_id","permission_id");--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_users_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "role-user" ADD CONSTRAINT "role-user_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role-user" ADD CONSTRAINT "role-user_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "passkeys_user_id_index" ON "passkeys" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_index" ON "session" USING btree ("userId");--> statement-breakpoint
ALTER TABLE "role-user" ADD CONSTRAINT "role_user_user_role_branch_unique" UNIQUE NULLS NOT DISTINCT("user_id","role_id","branch_id");