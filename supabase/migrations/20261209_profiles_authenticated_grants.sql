-- Allow authenticated clients to read profiles and update only their own row.
-- Row ownership remains enforced by the existing profiles RLS policies.
grant select on table public.profiles to authenticated;
grant update (
  username,
  display_name,
  avatar_path,
  bio,
  country_code,
  city,
  language,
  interests,
  visibility,
  updated_at
) on table public.profiles to authenticated;

-- Profile visibility policies consult these tables; their existing RLS
-- policies limit authenticated reads to rows involving the current user.
grant select on table public.blocks to authenticated;
grant select on table public.follows to authenticated;
