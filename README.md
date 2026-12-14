<p align="center">
  <img src=".github/banner.svg" alt="Boulangerie: Pedidos para una pastelería: panel web y app Android" width="100%">
</p>

# Boulangerie

Software de pedidos para una pastelería casera (Perú · soles · hora de Lima). Está pensado para una persona que no se lleva bien con la tecnología.

El repositorio tiene dos partes que usan la **misma base de datos de Supabase** y el **mismo usuario**:

| Carpeta | Qué es | Para qué sirve |
|---|---|---|
| `/` (raíz) | **Panel de administración web** (Next.js) | Revisar y corregir pedidos, ver clientes, precios, reportes y compras desde la computadora |
| `movil/` | **App Android** (Expo) | El trabajo del día a día: anotar pedidos, avanzar pasos, reloj del horno, avisos y audios de WhatsApp |

## Qué resuelve

El día a día lo hace la **app móvil**; el panel web sirve para administrar y revisar.

| Problema | Cómo lo resuelve |
|---|---|
| Le escriben por WhatsApp y se olvida | Pantalla **Hoy** con lo que se entrega hoy y mañana, más avisos en el celular (7 p. m. del día anterior y 7 a. m. del mismo día) |
| Le cambian la fecha y se enreda | Botón **Cambiar fecha** con historial («Antes era el viernes 30») y una etiqueta naranja en el pedido |
| Le mandan audios | Adjunta el audio al pedido, o lo comparte directo desde WhatsApp hacia la app |
| Termina una torta que era para otro día | Antes de empezar un pedido que es para dentro de 2 días o más, la app pregunta **«¡Espera! Este pedido no es para hoy»** |
| Pone el tiempo del horno en otra app | Reloj del horno y de enfriado dentro del pedido, con alarma y vibración |
| Compra lo que le falta | Lista de compras, que se puede ligar a cada pedido |

Los pasos de cada pedido siguen su forma de trabajar: **Comprar → Batir → Hornear → Enfriar y chantilly → Armar → Listo → Entregado**.

## Panel de administración (web)

Se entra con el mismo **usuario y contraseña** de la app (no hay registro de cuentas).

- **Resumen** — ventas del mes, pedidos de la semana, monto por cobrar, entregas de hoy y mañana, próximas entregas (7 días) y pedidos atrasados.
- **Pedidos** — tabla con búsqueda (cliente, teléfono o n.º de pedido), filtros por estado y rango de fechas, orden por fecha y exportación a CSV. Cada pedido tiene su ficha con productos, notas, mensaje de la torta, pago, avance por pasos, historial de cambios de fecha y audios. Desde ahí se puede editar, marcar como pagado, cambiar el paso, cancelar o reactivar. También se pueden crear pedidos nuevos.
- **Clientes** — lista armada a partir de los pedidos (agrupados por teléfono o, si no hay, por nombre): n.º de pedidos, total gastado, saldo por cobrar, último pedido y enlace a WhatsApp.
- **Productos** — catálogo con nombre, categoría y precio. Los productos no se borran: se desactivan.
- **Reportes** — ventas por mes (últimos 12 meses), productos más vendidos, resumen de cobros, pedidos entregados con saldo pendiente y exportación de todos los pedidos a CSV.
- **Compras** — lista de compras compartida con la app: agregar, marcar como comprado y borrar.

## Tecnología

- Web: Next.js 15 (App Router) + TypeScript, desplegado en Vercel
- Móvil: Expo (React Native) para Android
- Supabase: base de datos Postgres, autenticación y Storage (bucket privado `audios`)
- Diseño «Pistache & Crème» con la tipografía Atkinson Hyperlegible. La maqueta de referencia está en `diseno/`.

## Variables de entorno (web)

Ver `.env.example`. El panel solo necesita `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Base de datos

1. `supabase/schema.sql`: tablas, seguridad (RLS), bucket de audios y productos de ejemplo.
Los avisos (recordatorios y alarma del horno) los programa la app móvil en el propio celular; no hay tareas programadas en el servidor.

## Desarrollo (web)

```bash
npm install
npm run dev
```

Para la app móvil, ver `movil/`.

---

<p align="center">
  <sub>Hecho por <a href="https://github.com/jomaguevco">José Mariano Guevara</a> · Chiclayo, Perú</sub>
</p>
