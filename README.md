# Boulangerie

Software de pedidos para una pastelería casera. Está pensado para una persona que no se lleva bien con la tecnología: letra grande, botones grandes y una sola acción principal por pantalla.

Funciona como página web y como **app instalable en el celular (PWA)**.

## Qué resuelve

| Problema | Cómo lo resuelve |
|---|---|
| Le escriben por WhatsApp y se olvida | Pantalla **Hoy** con lo que se entrega hoy y mañana, más avisos en el celular (7 p. m. del día anterior y 7 a. m. del mismo día) |
| Le cambian la fecha y se enreda | Botón **Cambiar fecha** con historial («Antes era el viernes 30») y una etiqueta naranja en el pedido |
| Le mandan audios | Adjunta el audio al pedido, o lo comparte directo desde WhatsApp hacia la app |
| Termina una torta que era para otro día | Antes de empezar un pedido que es para dentro de 2 días o más, la app pregunta **«¡Espera! Este pedido no es para hoy»** |
| Pone el tiempo del horno en otra app | Reloj del horno y de enfriado dentro del pedido, con alarma, vibración y pantalla siempre encendida |
| Compra lo que le falta | Lista de compras, que se puede ligar a cada pedido |

Los pasos de cada pedido siguen su forma de trabajar: **Comprar → Batir → Hornear → Enfriar y chantilly → Armar → Listo → Entregado**.

## Tecnología

- Next.js 15 (App Router) + TypeScript
- Supabase (base de datos Postgres, autenticación, Storage para los audios, pg_cron para los avisos)
- Web Push (VAPID) para las notificaciones
- Vercel para el hosting
- Diseño «Pistache & Crème»: Cormorant Garamond + DM Sans. La maqueta de referencia está en `diseno/`.

## Variables de entorno

Ver `.env.example`.

## Base de datos

1. `supabase/schema.sql`: tablas, seguridad (RLS), bucket de audios y productos de ejemplo.
2. `supabase/avisos.sql`: tarea programada (cada minuto) que envía los avisos. Antes de ejecutarlo, reemplaza `TU_DOMINIO` y `TU_CRON_SECRET`.

## Desarrollo

```bash
npm install
npm run dev
```
