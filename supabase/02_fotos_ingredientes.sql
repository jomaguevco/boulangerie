-- Boulangerie · migración 2: fotos del diseño, ingredientes por producto y ajustes.
-- Ejecutar una sola vez en Supabase → SQL Editor (después de schema.sql).

-- Fotos del diseño de la torta (las que manda la clienta o las que toma ella)
create table if not exists public.pedido_fotos (
  id          bigint generated always as identity primary key,
  pedido_id   bigint not null references public.pedidos(id) on delete cascade,
  ruta        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists pedido_fotos_pedido_idx on public.pedido_fotos (pedido_id);

-- Ingredientes de cada producto (para armar la lista de compras sola)
create table if not exists public.producto_ingredientes (
  id           bigint generated always as identity primary key,
  producto_id  bigint not null references public.productos(id) on delete cascade,
  nombre       text not null,
  cantidad     numeric(10,2) not null default 0,
  unidad       text not null default 'g'
);
create index if not exists producto_ingredientes_producto_idx on public.producto_ingredientes (producto_id);

-- Ajustes simples (por ejemplo, cuántos pedidos aguanta en un día)
create table if not exists public.ajustes (
  clave  text primary key,
  valor  text not null
);
insert into public.ajustes (clave, valor) values ('max_pedidos_dia', '3')
on conflict (clave) do nothing;

alter table public.pedido_fotos          enable row level security;
alter table public.producto_ingredientes enable row level security;
alter table public.ajustes               enable row level security;

do $$
declare t text;
begin
  foreach t in array array['pedido_fotos','producto_ingredientes','ajustes'] loop
    execute format('drop policy if exists "duena" on public.%I', t);
    execute format('create policy "duena" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Bucket privado para las fotos
insert into storage.buckets (id, name, public)
values ('fotos', 'fotos', false)
on conflict (id) do nothing;

drop policy if exists "fotos duena" on storage.objects;
create policy "fotos duena" on storage.objects for all to authenticated
  using (bucket_id = 'fotos') with check (bucket_id = 'fotos');
