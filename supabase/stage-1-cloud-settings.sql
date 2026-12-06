begin;
set local lock_timeout='3s';
create table public.mirlume_bookmarks (
 user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 kind text not null check(kind in ('channel','dm')),
 message_id bigint not null,
 conversation_id uuid not null,
 created_at timestamptz not null default now(),
 primary key(user_id,kind,message_id)
);
alter table public.mirlume_bookmarks enable row level security;
revoke all on public.mirlume_bookmarks from public,anon,authenticated;
grant select,insert,delete on public.mirlume_bookmarks to authenticated;
create policy bookmarks_read on public.mirlume_bookmarks for select to authenticated using(user_id=(select auth.uid()) and ((kind='channel' and exists(select 1 from public.messages m where m.id=message_id and m.channel_id=conversation_id)) or (kind='dm' and exists(select 1 from public.direct_messages m where m.id=message_id and m.conversation_id=mirlume_bookmarks.conversation_id))));
create policy bookmarks_insert on public.mirlume_bookmarks for insert to authenticated with check(user_id=(select auth.uid()) and ((kind='channel' and exists(select 1 from public.messages m where m.id=message_id and m.channel_id=conversation_id)) or (kind='dm' and exists(select 1 from public.direct_messages m where m.id=message_id and m.conversation_id=mirlume_bookmarks.conversation_id))));
create policy bookmarks_delete on public.mirlume_bookmarks for delete to authenticated using(user_id=(select auth.uid()));
create index mirlume_bookmarks_scope on public.mirlume_bookmarks(user_id,kind,conversation_id);
create table public.mirlume_community_settings (
 server_id uuid primary key references public.servers(id) on delete cascade,
 welcome_text text not null default '' check(char_length(welcome_text)<=1000),
 accent_color text not null default '#75DCC2' check(accent_color ~ '^#[0-9a-fA-F]{6}$')
);
alter table public.mirlume_community_settings enable row level security;
revoke all on public.mirlume_community_settings from public,anon,authenticated;
grant select,insert,update on public.mirlume_community_settings to authenticated;
create policy community_settings_read on public.mirlume_community_settings for select to authenticated using(public.is_server_member(server_id));
create policy community_settings_insert on public.mirlume_community_settings for insert to authenticated with check(exists(select 1 from public.servers s where s.id=server_id and s.owner_id=(select auth.uid())));
create policy community_settings_update on public.mirlume_community_settings for update to authenticated using(exists(select 1 from public.servers s where s.id=server_id and s.owner_id=(select auth.uid()))) with check(exists(select 1 from public.servers s where s.id=server_id and s.owner_id=(select auth.uid())));
create table public.mirlume_availability (
 user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
 status text not null default 'invisible' check(status in ('online','idle','busy','invisible'))
);
alter table public.mirlume_availability enable row level security;
revoke all on public.mirlume_availability from public,anon,authenticated;
grant select,insert,update on public.mirlume_availability to authenticated;
create policy availability_read on public.mirlume_availability for select to authenticated using(user_id=(select auth.uid()) or (status<>'invisible' and exists(select 1 from public.profiles p where p.id=user_id)));
create policy availability_insert on public.mirlume_availability for insert to authenticated with check(user_id=(select auth.uid()));
create policy availability_update on public.mirlume_availability for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
commit;