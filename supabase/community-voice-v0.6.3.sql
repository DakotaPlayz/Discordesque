-- Community voice beta: one General voice room per community.
-- Audio is peer-to-peer WebRTC; only short-lived presence/signaling is stored.
begin;
create table if not exists public.community_voice_presence (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 server_id uuid not null references public.servers(id) on delete cascade,
 session_id uuid not null,
 expires_at timestamptz not null
);
create table if not exists public.community_voice_signals (
 id bigint generated always as identity primary key,
 server_id uuid not null references public.servers(id) on delete cascade,
 sender_id uuid not null references public.profiles(id) on delete cascade,
 recipient_id uuid not null references public.profiles(id) on delete cascade,
 sender_session uuid not null, recipient_session uuid not null,
 kind text not null check(kind in ('offer','answer','candidate')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and pg_column_size(payload)<=32768),
 created_at timestamptz not null default now(),
 check(sender_id<>recipient_id)
);
create index if not exists community_voice_signal_recipient on public.community_voice_signals(recipient_id,recipient_session,id);
alter table public.community_voice_presence enable row level security;
alter table public.community_voice_signals enable row level security;
revoke all on public.community_voice_presence,public.community_voice_signals from anon,authenticated;
-- Every operation validates membership server-side, including the signal recipient.
create or replace function public.community_voice_roster(sid uuid)
returns table(user_id uuid,session_id uuid,display_name text)
language sql stable security definer set search_path='' as $$
 select p.user_id,p.session_id,u.display_name from public.community_voice_presence p
 join public.profiles u on u.id=p.user_id
 join public.server_members m on m.server_id=p.server_id and m.user_id=p.user_id
 where p.server_id=sid and p.expires_at>now() and public.is_server_member(sid)
$$;
create or replace function public.community_voice_join(sid uuid,session_token uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_server_member(sid) then raise exception 'Community membership required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(sid::text,0));
 delete from public.community_voice_presence where expires_at<=now();
 delete from public.community_voice_signals where created_at<now()-interval '2 minutes';
 if (select count(*) from public.community_voice_presence where server_id=sid and user_id<>auth.uid())>=6 then raise exception 'Voice room is full (6 people)'; end if;
 insert into public.community_voice_presence values(auth.uid(),sid,session_token,now()+interval '45 seconds')
 on conflict(user_id) do update set server_id=excluded.server_id,session_id=excluded.session_id,expires_at=excluded.expires_at;
end $$;
create or replace function public.community_voice_leave(session_token uuid)
returns void language sql security definer set search_path='' as $$
 delete from public.community_voice_presence where user_id=auth.uid() and session_id=session_token
$$;
create or replace function public.community_voice_poll(sid uuid,session_token uuid,after_id bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if not public.is_server_member(sid) then raise exception 'Community membership required'; end if;
 update public.community_voice_presence set expires_at=now()+interval '45 seconds' where user_id=auth.uid() and server_id=sid and session_id=session_token and expires_at>now();
 if not found then raise exception 'Voice session expired'; end if;
 delete from public.community_voice_signals where recipient_id=auth.uid() and recipient_session=session_token and (id<=after_id or created_at<now()-interval '2 minutes');
 select jsonb_build_object('members',coalesce((select jsonb_agg(r) from public.community_voice_roster(sid) r),'[]'::jsonb),
 'signals',coalesce((select jsonb_agg(s order by s.id) from (select * from public.community_voice_signals where recipient_id=auth.uid() and recipient_session=session_token and server_id=sid and id>after_id order by id limit 100) s),'[]'::jsonb)) into result;
 return result;
end $$;
create or replace function public.community_voice_signal(sid uuid,session_token uuid,peer uuid,peer_token uuid,signal_kind text,signal_payload jsonb)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_server_member(sid) or not exists(select 1 from public.community_voice_presence where user_id=auth.uid() and server_id=sid and session_id=session_token and expires_at>now()) or not exists(select 1 from public.community_voice_presence p join public.server_members m on m.server_id=p.server_id and m.user_id=p.user_id where p.user_id=peer and p.server_id=sid and p.session_id=peer_token and p.expires_at>now()) then raise exception 'Voice membership expired'; end if;
 insert into public.community_voice_signals(server_id,sender_id,recipient_id,sender_session,recipient_session,kind,payload) values(sid,auth.uid(),peer,session_token,peer_token,signal_kind,signal_payload);
end $$;
revoke all on function public.community_voice_roster(uuid),public.community_voice_join(uuid,uuid),public.community_voice_leave(uuid),public.community_voice_poll(uuid,uuid,bigint),public.community_voice_signal(uuid,uuid,uuid,uuid,text,jsonb) from public,anon;
grant execute on function public.community_voice_roster(uuid),public.community_voice_join(uuid,uuid),public.community_voice_leave(uuid),public.community_voice_poll(uuid,uuid,bigint),public.community_voice_signal(uuid,uuid,uuid,uuid,text,jsonb) to authenticated;
commit;
