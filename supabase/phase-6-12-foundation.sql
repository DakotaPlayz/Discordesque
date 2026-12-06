-- Additive beta foundation; no existing tables or policies modified.
begin;
set local lock_timeout = '3s';
create table public.mirlume_synced_drafts (
 user_id uuid not null references public.profiles(id) on delete cascade,
 kind text not null check (kind in ('channel','dm')),
 conversation_id uuid not null,
 body text not null check (char_length(body)<=16000),
 updated_at timestamptz not null default now(),
 primary key(user_id,kind,conversation_id)
);
alter table public.mirlume_synced_drafts enable row level security;
revoke all on public.mirlume_synced_drafts from public,anon,authenticated;
grant select,insert,update,delete on public.mirlume_synced_drafts to authenticated;
create policy draft_owner on public.mirlume_synced_drafts for all to authenticated
 using (user_id=(select auth.uid()))
 with check (user_id=(select auth.uid()) and ((kind='channel' and exists(select 1 from public.channels c where c.id=conversation_id)) or (kind='dm' and public.is_dm_participant(conversation_id))));
create table public.mirlume_user_preferences (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 notifications_enabled boolean not null default true,
 mention_notifications boolean not null default true,
 dm_notifications boolean not null default true,
 show_social_links boolean not null default false
);
alter table public.mirlume_user_preferences enable row level security;
revoke all on public.mirlume_user_preferences from public,anon,authenticated;
grant select,insert,update,delete on public.mirlume_user_preferences to authenticated;
create policy preferences_owner on public.mirlume_user_preferences for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create table public.mirlume_profile_links (
 user_id uuid not null references public.profiles(id) on delete cascade,
 slot smallint not null check(slot between 1 and 5),
 label text not null check(char_length(label) between 1 and 40),
 url text not null check(char_length(url)<=2048 and url ~ '^https://[^[:space:]]+$'),
 is_visible boolean not null default false,
 primary key(user_id,slot)
);
alter table public.mirlume_profile_links enable row level security;
revoke all on public.mirlume_profile_links from public,anon,authenticated;
grant select,insert,update,delete on public.mirlume_profile_links to authenticated;
create policy links_read on public.mirlume_profile_links for select to authenticated using(user_id=(select auth.uid()) or (is_visible and exists(select 1 from public.profiles p where p.id=user_id)));
create policy links_insert on public.mirlume_profile_links for insert to authenticated with check(user_id=(select auth.uid()));
create policy links_update on public.mirlume_profile_links for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy links_delete on public.mirlume_profile_links for delete to authenticated using(user_id=(select auth.uid()));
commit;
