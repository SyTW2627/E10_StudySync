-- Migración: marcar como verificadas las salas de profesores verificados (SCRUM-82)
--
-- Una sala es «verificada» cuando la creó un profesor verificado. La marca no puede escribirla un
-- usuario (permisos por columna), así que la ponen estos dos triggers:
--  1. Al CREAR una sala: si su creador es profesor verificado, nace verificada.
--  2. Al CAMBIAR profesor_verificado de un perfil (aprobar o retirar): se actualizan todas sus salas.

-- 1. Al crear la sala. Solo SUBE la marca: una sala que ya llegue verificada (la pone un
--    administrador a mano) se queda como está.
create or replace function public.marcar_sala_verificada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.verificada then
    new.verificada := exists (
      select 1 from public.perfiles
       where id = new.creator_id and profesor_verificado
    );
  end if;
  return new;
end;
$$;

drop trigger if exists marcar_sala_verificada on public.salas;
create trigger marcar_sala_verificada
  before insert on public.salas
  for each row execute function public.marcar_sala_verificada();

-- 2. Al aprobar o retirar la verificación de un profesor: sus salas siguen su estado
create or replace function public.sincronizar_salas_verificadas()
returns trigger
language plpgsql
security definer          -- ningún usuario puede escribir salas.verificada
set search_path = ''
as $$
begin
  update public.salas
     set verificada = new.profesor_verificado
   where creator_id = new.id
     and verificada is distinct from new.profesor_verificado;
  return new;
end;
$$;

drop trigger if exists sincronizar_salas_verificadas on public.perfiles;
create trigger sincronizar_salas_verificadas
  after update of profesor_verificado on public.perfiles
  for each row
  when (old.profesor_verificado is distinct from new.profesor_verificado)
  execute function public.sincronizar_salas_verificadas();

-- Los dispara Postgres solo: nadie tiene que poder llamarlas por la API
revoke execute on function public.marcar_sala_verificada() from public, anon, authenticated;
revoke execute on function public.sincronizar_salas_verificadas() from public, anon, authenticated;

-- Salas que ya existían de profesores ya verificados (por ejemplo, la de profetest)
update public.salas s
   set verificada = true
 where not s.verificada
   and exists (
     select 1 from public.perfiles p
      where p.id = s.creator_id and p.profesor_verificado
   );