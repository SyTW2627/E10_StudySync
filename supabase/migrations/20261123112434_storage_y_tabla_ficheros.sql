alter table public.ficheros
  add column if not exists nombre text not null default 'archivo',
  add column if not exists tipo_mime text not null default 'application/pdf',
  add column if not exists tamano int8 not null default 0;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'ficheros_tamano_valido'
       and conrelid = 'public.ficheros'::regclass
  ) then
    alter table public.ficheros
      add constraint ficheros_tamano_valido
      check (tamano >= 0 and tamano <= 10485760);
  end if;
end
$$;

create index if not exists idx_ficheros_sala_created
  on public.ficheros (sala_id, created_at desc);


insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ficheros-salas',
  'ficheros-salas',
  false,
  10485760,
  array[
    'application/pdf',
    'image/png',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;


alter table public.ficheros enable row level security;

drop policy if exists "ficheros_select_participantes" on public.ficheros;
create policy "ficheros_select_participantes"
  on public.ficheros
  for select
  to authenticated
  using (public.es_participante(sala_id));

drop policy if exists "ficheros_insert_participantes" on public.ficheros;
create policy "ficheros_insert_participantes"
  on public.ficheros
  for insert
  to authenticated
  with check (
    public.es_participante(sala_id)
    and subido_por = auth.uid()
  );

drop policy if exists "ficheros_delete_autor_o_admin" on public.ficheros;
create policy "ficheros_delete_autor_o_admin"
  on public.ficheros
  for delete
  to authenticated
  using (
    subido_por = auth.uid()
    or public.es_admin_sala(sala_id)
  );

drop policy if exists "storage_ficheros_select_participantes" on storage.objects;
create policy "storage_ficheros_select_participantes"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'ficheros-salas'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and public.es_participante(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "storage_ficheros_insert_participantes" on storage.objects;
create policy "storage_ficheros_insert_participantes"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'ficheros-salas'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and public.es_participante(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "storage_ficheros_delete_autor_o_admin" on storage.objects;
create policy "storage_ficheros_delete_autor_o_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'ficheros-salas'
    and (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    and (
      owner = auth.uid()
      or public.es_admin_sala(((storage.foldername(name))[1])::uuid)
    )
  );

do $$
begin
  if not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'ficheros'
  ) then
    alter publication supabase_realtime add table public.ficheros;
  end if;
end
$$;

alter table public.ficheros replica identity full;