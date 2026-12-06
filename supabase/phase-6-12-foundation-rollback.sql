-- Non-destructive rollback: disable client access, preserve all newly collected data.
begin;
revoke all on public.mirlume_synced_drafts, public.mirlume_user_preferences, public.mirlume_profile_links from public,anon,authenticated;
commit;
