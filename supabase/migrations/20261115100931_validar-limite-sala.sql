-- Migración: validar el límite de participantes al editar una sala (SCRUM-55)
--
-- Al editar una sala se puede bajar su límite de participantes, y la base de datos no lo
-- impedía: una sala con 3 personas dentro podía quedarse con límite 2. Este trigger lo evita
-- sea cual sea el camino (la aplicación, el panel o el SQL Editor).
-- Va en un trigger y no en la Server Action porque así se comprueba dentro de la misma
-- transacción que el cambio: si alguien entra justo a la vez, el bloqueo de fila de unirse_sala
-- los atiende de uno en uno y el recuento es siempre el correcto.
--
-- Código de error (el cliente lo lee en error.code):  SL007  límite menor que los participantes

create or replace function public.validar_limite_sala()
returns trigger
language plpgsql
security definer          -- cuenta todos los participantes, aunque el RLS no deje verlos a quien edita
set search_path = ''
as $$
declare
  v_ocupados int;
begin
  -- Solo importa si el límite BAJA
  if new.limite_usuarios < old.limite_usuarios then
    select count(*) into v_ocupados
      from public.participantes
     where sala_id = new.id;

    if new.limite_usuarios < v_ocupados then
      raise exception 'El límite (%) no puede ser menor que los participantes actuales (%)',
        new.limite_usuarios, v_ocupados
        using errcode = 'SL007';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists validar_limite_sala on public.salas;
create trigger validar_limite_sala
  before update of limite_usuarios on public.salas
  for each row execute function public.validar_limite_sala();

-- Lo dispara Postgres solo: nadie tiene que poder llamarla por la API
revoke execute on function public.validar_limite_sala() from public, anon, authenticated;