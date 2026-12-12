-- Authenticated post interactions; existing RLS policies retain ownership
-- checks for writes and keep saved-post rows private to their owner.
grant select, insert, delete on table public.likes to authenticated;
grant select, insert on table public.comments to authenticated;
grant select, insert, delete on table public.saved_posts to authenticated;
