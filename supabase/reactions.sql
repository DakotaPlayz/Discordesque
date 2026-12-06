-- Additive migration; run once in Supabase SQL Editor.
create table if not exists public.mirlume_reactions (
  kind text not null check (kind in ('channel','dm')),
  message_id text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍','❤️','😂','🔥','🎉','😮','😢','👀','💯','🙌','🤔','👎')),
  primary key(kind,message_id,user_id,emoji)
);
alter table public.mirlume_reactions enable row level security;
revoke all on public.mirlume_reactions from anon, authenticated;
grant select,insert,delete on public.mirlume_reactions to authenticated;
drop policy if exists reaction_read on public.mirlume_reactions;
create policy reaction_read on public.mirlume_reactions for select to authenticated using (
 (kind='channel' and exists(select 1 from public.messages m where m.id::text=message_id))
 or (kind='dm' and exists(select 1 from public.direct_messages m where m.id::text=message_id))
);
drop policy if exists reaction_insert on public.mirlume_reactions;
create policy reaction_insert on public.mirlume_reactions for insert to authenticated with check (
 user_id=auth.uid() and ((kind='channel' and exists(select 1 from public.messages m where m.id::text=message_id))
 or (kind='dm' and exists(select 1 from public.direct_messages m where m.id::text=message_id)))
);
drop policy if exists reaction_delete on public.mirlume_reactions;
create policy reaction_delete on public.mirlume_reactions for delete to authenticated using (user_id=auth.uid());
