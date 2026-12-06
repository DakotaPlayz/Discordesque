begin;
set local lock_timeout='3s';
alter table public.mirlume_reactions drop constraint mirlume_reactions_emoji_check, add constraint mirlume_reactions_emoji_check check (emoji in ('👍','❤️','😂','🔥','🎉','😮','😢','👀','💯','🙌','🤔','👎','😍','😎','😭','🤣','🥳','💀','✅','❌','🚀','💜','🤝','🙏','😡','😴','🫡','✨','💪','👏','🤯','🎮'));
create table public.mirlume_channel_pins (
 message_id bigint primary key references public.messages(id) on delete cascade,
 pinned_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now()
);
create table public.mirlume_dm_pins (
 message_id bigint primary key references public.direct_messages(id) on delete cascade,
 pinned_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.mirlume_channel_pins enable row level security;
alter table public.mirlume_dm_pins enable row level security;
revoke all on public.mirlume_channel_pins,public.mirlume_dm_pins from public,anon,authenticated;
grant select,insert,delete on public.mirlume_channel_pins,public.mirlume_dm_pins to authenticated;
create policy channel_pin_read on public.mirlume_channel_pins for select to authenticated using(exists(select 1 from public.messages m where m.id=message_id));
create policy channel_pin_insert on public.mirlume_channel_pins for insert to authenticated with check(pinned_by=(select auth.uid()) and exists(select 1 from public.messages m join public.channels c on c.id=m.channel_id join public.servers s on s.id=c.server_id where m.id=message_id and s.owner_id=(select auth.uid())));
create policy channel_pin_delete on public.mirlume_channel_pins for delete to authenticated using(exists(select 1 from public.messages m join public.channels c on c.id=m.channel_id join public.servers s on s.id=c.server_id where m.id=message_id and s.owner_id=(select auth.uid())));
create policy dm_pin_read on public.mirlume_dm_pins for select to authenticated using(exists(select 1 from public.direct_messages m where m.id=message_id));
create policy dm_pin_insert on public.mirlume_dm_pins for insert to authenticated with check(pinned_by=(select auth.uid()) and exists(select 1 from public.direct_messages m where m.id=message_id));
create policy dm_pin_delete on public.mirlume_dm_pins for delete to authenticated using(exists(select 1 from public.direct_messages m where m.id=message_id));
commit;