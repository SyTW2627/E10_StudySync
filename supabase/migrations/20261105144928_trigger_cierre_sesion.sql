-- 1. Función del trigger (SCRUM-19)
create or replace function public.cerrar_sesion()
returns trigger
language plpgsql
security definer
as $$
declare
  v_minutos integer;
begin
  if new.salida > now() then
    new.salida := now();
  end if;

  v_minutos := extract(epoch from (new.salida - old.entrada)) / 60;

  if v_minutos > 0 then
    update public.perfiles
    set minutos_totales = coalesce(minutos_totales, 0) + v_minutos
    where id = new.user_id;
  end if;

  return new;
end;
$$;

create trigger trigger_cerrar_sesion
  before update of salida on public.sesiones
  for each row
  when (old.salida is null and new.salida is not null)
  execute function public.cerrar_sesion();