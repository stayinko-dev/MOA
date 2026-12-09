-- Authenticated users can use the posts/media tables; existing RLS policies
-- restrict reads by visibility and writes to rows owned by auth.uid().
grant select, insert, update, delete on table public.posts to authenticated;
grant select, insert, update, delete on table public.post_media to authenticated;
grant select, insert, update, delete on table public.post_topics to authenticated;
