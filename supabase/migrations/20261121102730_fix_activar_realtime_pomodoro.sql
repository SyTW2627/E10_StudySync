do $$
begin
  if not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'pomodoro'
  ) then
    alter publication supabase_realtime add table public.pomodoro;
  end if;
end
$$;

alter table public.pomodoro replica identity full;