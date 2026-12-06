-- Author-only message edits and deletes; reply references remain within the conversation.
begin;
do $migration$
declare t text; idtype text;
begin
foreach t in array array['messages','direct_messages'] loop
 select format_type(a.atttypid,a.atttypmod) into idtype from pg_attribute a where a.attrelid=format('public.%I',t)::regclass and a.attname='id';
 execute format('alter table public.%I add column if not exists reply_to %s references public.%I(id) on delete set null',t,idtype,t);
 execute format('alter table public.%I add column if not exists edited_at timestamptz',t);
 execute format('drop policy if exists mirlume_author_edit on public.%I',t);
 execute format('create policy mirlume_author_edit on public.%I for update to authenticated using (author_id=auth.uid()) with check (author_id=auth.uid())',t);
 execute format('drop policy if exists mirlume_author_delete on public.%I',t);
 execute format('create policy mirlume_author_delete on public.%I for delete to authenticated using (author_id=auth.uid())',t);
 execute format('revoke update on public.%I from authenticated',t);
 execute format('grant update (body,edited_at), delete on public.%I to authenticated',t);
end loop;
end $migration$;
create or replace function public.mirlume_validate_reply() returns trigger language plpgsql security invoker set search_path=public as $$
begin
 if new.reply_to is not null then
 if tg_table_name='messages' then
 if not exists(select 1 from public.messages m where m.id=new.reply_to and m.channel_id=new.channel_id) then raise exception 'Invalid reply'; end if;
 else
 if not exists(select 1 from public.direct_messages m where m.id=new.reply_to and m.conversation_id=new.conversation_id) then raise exception 'Invalid reply'; end if;
 end if;
 end if;
 return new;
end $$;
drop trigger if exists mirlume_reply_guard on public.messages;
create trigger mirlume_reply_guard before insert on public.messages for each row execute function public.mirlume_validate_reply();
drop trigger if exists mirlume_reply_guard on public.direct_messages;
create trigger mirlume_reply_guard before insert on public.direct_messages for each row execute function public.mirlume_validate_reply();
commit;
