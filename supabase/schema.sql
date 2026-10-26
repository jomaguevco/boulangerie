-- Boulangerie · esquema de base de datos
-- Ejecutar una sola vez en Supabase → SQL Editor.

set timezone = 'America/Lima';

-- ─── Productos (catálogo con precios) ───────────────────────────────────────
create table if not exists public.productos (
  id          bigint generated always as identity primary key,
  nombre      text not null,
  categoria   text not null default 'Tortas',
  precio      numeric(10,2) not null default 0,
  activo      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ─── Pedidos ────────────────────────────────────────────────────────────────
-- paso: 0 Por empezar · 1 Comprar · 2 Batir · 3 Hornear · 4 Enfriar y chantilly
--       5 Armar y decorar · 6 Listo para entregar · 7 Entregado
create table if not exists public.pedidos (
  id                bigint generated always as identity (start with 1001) primary key,
  cliente_nombre    text not null,
  cliente_telefono  text,
  fecha_entrega     date not null,
  hora_entrega      time,
  descripcion       text,
  mensaje_torta     text,
  notas             text,
  total             numeric(10,2) not null default 0,
  adelanto          numeric(10,2) not null default 0,
  paso              smallint not null default 0 check (paso between 0 and 7),
  cancelado         boolean not null default false,
  fecha_cambiada    boolean not null default false,
  timer_fin         timestamptz,
  timer_nombre      text,
  aviso_timer       boolean not null default false,
  aviso_dia_antes   boolean not null default false,
  aviso_mismo_dia   boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists pedidos_fecha_idx on public.pedidos (fecha_entrega);

create table if not exists public.pedido_items (
  id          bigint generated always as identity primary key,
  pedido_id   bigint not null references public.pedidos(id) on delete cascade,
  producto_id bigint references public.productos(id) on delete set null,
  nombre      text not null,
  precio      numeric(10,2) not null default 0,
  cantidad    integer not null default 1 check (cantidad > 0)
);
create index if not exists pedido_items_pedido_idx on public.pedido_items (pedido_id);

-- Historial de cambios de fecha (para que no se enrede)
create table if not exists public.cambios_fecha (
  id              bigint generated always as identity primary key,
  pedido_id       bigint not null references public.pedidos(id) on delete cascade,
  fecha_anterior  date not null,
  hora_anterior   time,
  fecha_nueva     date not null,
  hora_nueva      time,
  created_at      timestamptz not null default now()
);

-- Audios de WhatsApp adjuntos al pedido
create table if not exists public.pedido_audios (
  id          bigint generated always as identity primary key,
  pedido_id   bigint not null references public.pedidos(id) on delete cascade,
  ruta        text not null,
  nombre      text,
  created_at  timestamptz not null default now()
);

-- Lista de compras
create table if not exists public.compras (
  id          bigint generated always as identity primary key,
  texto       text not null,
  comprado    boolean not null default false,
  pedido_id   bigint references public.pedidos(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Suscripciones de notificaciones (celulares)
create table if not exists public.suscripciones (
  id          bigint generated always as identity primary key,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

-- ─── Cambio de fecha: guarda historial y reinicia avisos ────────────────────
create or replace function public.registrar_cambio_fecha() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if new.fecha_entrega is distinct from old.fecha_entrega
     or new.hora_entrega is distinct from old.hora_entrega then
    insert into public.cambios_fecha (pedido_id, fecha_anterior, hora_anterior, fecha_nueva, hora_nueva)
    values (old.id, old.fecha_entrega, old.hora_entrega, new.fecha_entrega, new.hora_entrega);
    new.fecha_cambiada  := true;
    new.aviso_dia_antes := false;
    new.aviso_mismo_dia := false;
  end if;
  if new.timer_fin is distinct from old.timer_fin then
    new.aviso_timer := false;
  end if;
  return new;
end $$;

drop trigger if exists pedidos_cambio_fecha on public.pedidos;
create trigger pedidos_cambio_fecha before update on public.pedidos
for each row execute function public.registrar_cambio_fecha();

-- ─── Seguridad: solo la dueña (usuario con sesión) ve y edita ──────────────
alter table public.productos     enable row level security;
alter table public.pedidos       enable row level security;
alter table public.pedido_items  enable row level security;
alter table public.cambios_fecha enable row level security;
alter table public.pedido_audios enable row level security;
alter table public.compras       enable row level security;
alter table public.suscripciones enable row level security;

do $$
declare t text;
begin
  foreach t in array array['productos','pedidos','pedido_items','cambios_fecha','pedido_audios','compras','suscripciones'] loop
    execute format('drop policy if exists "duena" on public.%I', t);
    execute format('create policy "duena" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ─── Audios en Storage (privado) ────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('audios', 'audios', false)
on conflict (id) do nothing;

drop policy if exists "audios duena" on storage.objects;
create policy "audios duena" on storage.objects for all to authenticated
  using (bucket_id = 'audios') with check (bucket_id = 'audios');

-- ─── Productos de ejemplo (se pueden editar en la app) ─────────────────────
insert into public.productos (nombre, categoria, precio)
select * from (values
  ('Torta de chocolate 1 kg', 'Tortas', 85),
  ('Torta de vainilla con chantilly 1 kg', 'Tortas', 75),
  ('Torta tres leches 1 kg', 'Tortas', 80),
  ('Tarta de fresas', 'Tartas', 60),
  ('Cheesecake de maracuyá', 'Tartas', 55),
  ('Pie de limón', 'Tartas', 45),
  ('Alfajores, caja x12', 'Postres', 30),
  ('Cupcakes x6', 'Postres', 36)
) as v(nombre, categoria, precio)
where not exists (select 1 from public.productos);
