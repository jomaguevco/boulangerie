"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Pedido } from "@/lib/tipos";
import { fechaNumerica, soles } from "@/lib/fechas";
import { cargarPedidos, claveCliente, linkWhatsapp, normalizarNombre, normalizarTelefono, saldo, telefonoBonito } from "@/lib/pedidos";
import { Cabecera, MensajeError, Vacio } from "@/components/ui";
import Icono from "@/components/Icono";

type Cliente = {
  clave: string;
  nombre: string;
  telefono: string | null;
  pedidos: number;
  gastado: number;
  porCobrar: number;
  ultimo: string;
};

type Orden = "gastado" | "pedidos" | "ultimo" | "nombre";

function agrupar(pedidos: Pedido[]): Cliente[] {
  const m = new Map<string, Cliente>();
  // De más nuevo a más antiguo: el nombre y teléfono que se muestran son los del pedido más reciente.
  const orden = [...pedidos].sort((a, b) => b.fecha_entrega.localeCompare(a.fecha_entrega) || b.id - a.id);
  for (const p of orden) {
    const k = claveCliente(p);
    const c = m.get(k) ?? { clave: k, nombre: p.cliente_nombre.trim(), telefono: p.cliente_telefono, pedidos: 0, gastado: 0, porCobrar: 0, ultimo: p.fecha_entrega };
    if (!p.cancelado) {
      c.pedidos++;
      c.gastado += Number(p.total);
      c.porCobrar += saldo(p);
    }
    m.set(k, c);
  }
  return Array.from(m.values());
}

export default function Clientes() {
  const router = useRouter();
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [orden, setOrden] = useState<Orden>("gastado");

  useEffect(() => {
    cargarPedidos().then(setPedidos).catch((e) => setError((e as Error).message));
  }, []);

  const clientes = useMemo(() => agrupar(pedidos ?? []), [pedidos]);

  const lista = useMemo(() => {
    const t = q.trim();
    const dig = normalizarTelefono(t.replace(/\D/g, ""));
    const r = clientes.filter((c) =>
      !t || normalizarNombre(c.nombre).includes(normalizarNombre(t)) || (dig.length >= 3 && normalizarTelefono(c.telefono).includes(dig)));
    r.sort((a, b) =>
      orden === "nombre" ? a.nombre.localeCompare(b.nombre, "es")
        : orden === "pedidos" ? b.pedidos - a.pedidos
        : orden === "ultimo" ? b.ultimo.localeCompare(a.ultimo)
        : b.gastado - a.gastado);
    return r;
  }, [clientes, q, orden]);

  function verPedidos(c: Cliente) {
    router.push(`/pedidos?estado=todos&q=${encodeURIComponent(c.telefono || c.nombre)}`);
  }

  return (
    <>
      <Cabecera titulo="Clientes" descripcion="Lista armada a partir de los pedidos: se agrupan por número de teléfono (o por nombre si no tienen teléfono)." />

      {error && <MensajeError>No se pudieron cargar los datos: {error}</MensajeError>}

      <section className="tarjeta">
        <div className="filtros">
          <label className="campo ancho">
            Buscar
            <span className="buscador">
              <Icono nombre="buscar" tam={18} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o teléfono" />
            </span>
          </label>
          <label className="campo" style={{ flex: "0 1 220px" }}>
            Ordenar por
            <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
              <option value="gastado">Total gastado</option>
              <option value="pedidos">N.º de pedidos</option>
              <option value="ultimo">Último pedido</option>
              <option value="nombre">Nombre (A–Z)</option>
            </select>
          </label>
        </div>

        {!pedidos ? (
          <div className="cargando">Cargando clientes…</div>
        ) : lista.length === 0 ? (
          <Vacio titulo={clientes.length ? "No hay clientes con esa búsqueda" : "Todavía no hay clientes"} />
        ) : (
          <div className="tabla-env">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Teléfono</th>
                  <th className="derecha">Pedidos</th>
                  <th className="derecha">Total gastado</th>
                  <th className="derecha">Por cobrar</th>
                  <th>Último pedido</th>
                  <th><span className="oculto-visual">Contacto</span></th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.clave} className="clic" onClick={() => verPedidos(c)} title="Ver sus pedidos">
                    <td className="negrita">{c.nombre}</td>
                    <td className="num">{c.telefono ? telefonoBonito(c.telefono) : <span className="suave">—</span>}</td>
                    <td className="derecha num">{c.pedidos}</td>
                    <td className="derecha num">{soles(c.gastado)}</td>
                    <td className="derecha num">{c.porCobrar > 0 ? soles(c.porCobrar) : <span className="suave">—</span>}</td>
                    <td className="num">{fechaNumerica(c.ultimo)}</td>
                    <td className="derecha">
                      {c.telefono && (
                        <a className="btn btn-secundario btn-chico" href={linkWhatsapp(c.telefono)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                          WhatsApp
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={7}>{lista.length} cliente{lista.length === 1 ? "" : "s"}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
