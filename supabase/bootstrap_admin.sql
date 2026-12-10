-- Run ONCE after creating your own account in Supabase Authentication > Users.
-- Replace the placeholder with your real Auth user UID. Never put a password here.
insert into public.profiles(id, display_name, role, is_active)
values ('REPLACE_WITH_YOUR_AUTH_USER_UUID'::uuid, 'Rolando Fernandez', 'admin', true)
on conflict (id) do nothing;
