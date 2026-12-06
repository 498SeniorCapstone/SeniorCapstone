CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  event_key text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('welcome', 'recipe_added', 'recipe_followup', 'shopping_reminder')),
  title text NOT NULL,
  message text NOT NULL,
  recipe_id bigint REFERENCES public.recipe (id) ON DELETE SET NULL,
  my_recipe_id bigint REFERENCES public.my_recipes (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  dismissed_at timestamptz,
  CONSTRAINT notifications_user_event_key UNIQUE (user_id, event_key)
);

CREATE INDEX notifications_user_inbox_idx
  ON public.notifications (user_id, created_at DESC)
  WHERE dismissed_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own notifications"
  ON public.notifications
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Users can create their own notifications"
  ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Users can dismiss their own notifications"
  ON public.notifications
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE ON public.notifications TO authenticated;

NOTIFY pgrst, 'reload schema';
