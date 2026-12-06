do $$ begin
 if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='mirlume_reactions') then
 alter publication supabase_realtime add table public.mirlume_reactions;
 end if;
end $$;
