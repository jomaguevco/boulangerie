-- Boulangerie · avisos automáticos al celular
-- Cada minuto revisa qué avisos tocan y se los pasa a la web (/api/avisos), que los envía.
-- Antes de ejecutar: reemplazar TU_DOMINIO y TU_CRON_SECRET (el mismo valor de CRON_SECRET en Vercel).

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.enviar_avisos() returns void
language plpgsql security definer set search_path = public as $$
declare
  ahora_lima timestamp := now() at time zone 'America/Lima';
  hoy date := (now() at time zone 'America/Lima')::date;
  msgs jsonb := '[]'::jsonb;
  subs jsonb;
  r record;
begin
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)), '[]'::jsonb)
    into subs from suscripciones;
  -- Sin celulares registrados no se marca nada, para no perder los avisos.
  if jsonb_array_length(subs) = 0 then return; end if;

  -- Reloj del horno / enfriado terminado
  for r in
    select id, cliente_nombre, timer_nombre from pedidos
    where timer_fin is not null and timer_fin <= now() and not aviso_timer
  loop
    msgs := msgs || jsonb_build_object(
      'titulo', '⏰ ¡Ya es hora! ' || coalesce(r.timer_nombre, 'Horno'),
      'cuerpo', 'Pedido de ' || r.cliente_nombre,
      'url', '/pedido/' || r.id, 'tag', 'reloj-' || r.id, 'importante', true);
    update pedidos set aviso_timer = true where id = r.id;
  end loop;

  -- El mismo día, desde las 7 a. m.
  if extract(hour from ahora_lima) >= 7 then
    for r in
      select p.id, p.cliente_nombre, p.hora_entrega,
             coalesce((select string_agg(i.cantidad || ' × ' || i.nombre, ', ') from pedido_items i where i.pedido_id = p.id), p.descripcion, '') as que
      from pedidos p
      where p.fecha_entrega = hoy and not p.aviso_mismo_dia and not p.cancelado and p.paso < 7
    loop
      msgs := msgs || jsonb_build_object(
        'titulo', '🎂 HOY entregas a ' || r.cliente_nombre,
        'cuerpo', r.que || coalesce(' · a las ' || to_char(r.hora_entrega, 'HH12:MI AM'), ''),
        'url', '/pedido/' || r.id, 'tag', 'hoy-' || r.id, 'importante', true);
      update pedidos set aviso_mismo_dia = true where id = r.id;
    end loop;
  end if;

  -- El día anterior, desde las 7 p. m.
  if extract(hour from ahora_lima) >= 19 then
    for r in
      select p.id, p.cliente_nombre, p.hora_entrega,
             coalesce((select string_agg(i.cantidad || ' × ' || i.nombre, ', ') from pedido_items i where i.pedido_id = p.id), p.descripcion, '') as que
      from pedidos p
      where p.fecha_entrega = hoy + 1 and not p.aviso_dia_antes and not p.cancelado and p.paso < 7
    loop
      msgs := msgs || jsonb_build_object(
        'titulo', '📅 MAÑANA entregas a ' || r.cliente_nombre,
        'cuerpo', r.que || coalesce(' · a las ' || to_char(r.hora_entrega, 'HH12:MI AM'), '') || '. ¿Te falta comprar algo?',
        'url', '/pedido/' || r.id, 'tag', 'manana-' || r.id);
      update pedidos set aviso_dia_antes = true where id = r.id;
    end loop;
  end if;

  if jsonb_array_length(msgs) > 0 then
    perform net.http_post(
      url := 'https://TU_DOMINIO/api/avisos',
      body := jsonb_build_object('mensajes', msgs, 'suscripciones', subs),
      headers := jsonb_build_object('content-type', 'application/json', 'x-cron-secret', 'TU_CRON_SECRET'),
      timeout_milliseconds := 20000);
  end if;
end $$;

-- Nadie puede llamarla desde la app: solo la tarea programada.
revoke all on function public.enviar_avisos() from public, anon, authenticated;

select cron.unschedule('boulangerie-avisos') where exists (select 1 from cron.job where jobname = 'boulangerie-avisos');
select cron.schedule('boulangerie-avisos', '* * * * *', 'select public.enviar_avisos()');
