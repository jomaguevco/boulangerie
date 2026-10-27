import { View } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import type { Pedido } from "@/lib/tipos";
import { cuando, diasHasta, hora } from "@/lib/fechas";
import { ENTREGADO, PASOS } from "@/lib/pasos";
import { C, T } from "@/lib/tema";
import { Chip, Fila, Tarjeta, Texto, Titulo } from "./ui";

export function queLleva(p: Pedido): string {
  const items = (p.pedido_items ?? []).map((i) => (i.cantidad > 1 ? `${i.cantidad} × ${i.nombre}` : i.nombre));
  if (p.descripcion) items.push(p.descripcion);
  return items.join(" · ") || "Sin detalle";
}

export function ChipCuando({ fecha, grande }: { fecha: string; grande?: boolean }) {
  const n = diasHasta(fecha);
  return <Chip grande={grande} icono="calendar-outline" texto={cuando(fecha)} tono={n < 0 ? "rojo" : n === 0 ? "naranja" : n === 1 ? "verde" : "gris"} />;
}

export default function TarjetaPedido({ p }: { p: Pedido }) {
  const paso = PASOS[p.paso];
  const atrasado = diasHasta(p.fecha_entrega) < 0 && p.paso < ENTREGADO;
  const terminado = p.paso >= ENTREGADO || p.cancelado;
  const saldo = Math.max(0, Number(p.total) - Number(p.adelanto));
  return (
    <Tarjeta
      onPress={() => router.push(`/pedido/${p.id}`)}
      acento={atrasado ? C.alerta : terminado ? C.borde : C.accion}
      style={{ opacity: terminado ? 0.7 : 1 }}
    >
      <Fila entre>
        <Fila style={{ gap: 8 }}>
          <ChipCuando fecha={p.fecha_entrega} />
          {p.hora_entrega && <Texto negrita>{hora(p.hora_entrega)}</Texto>}
        </Fila>
        <Texto suave tam={T.chico}>#{p.id}</Texto>
      </Fila>

      <View style={{ gap: 2 }}>
        <Titulo tam={T.titulo}>{p.cliente_nombre}</Titulo>
        <Texto numberOfLines={2}>{queLleva(p)}</Texto>
      </View>

      {p.fecha_cambiada && <Chip tono="naranja" icono="swap-horizontal" texto="Le cambiaron la fecha" />}

      <Fila entre>
        <Fila style={{ gap: 8 }}>
          <Chip
            icono={p.cancelado ? "close-circle-outline" : paso.icono}
            texto={p.cancelado ? "Cancelado" : paso.corto}
            tono={p.cancelado ? "rojo" : p.paso >= ENTREGADO ? "verde" : p.paso === 0 ? "gris" : "naranja"}
          />
          {saldo > 0 && !p.cancelado && <Chip tono="gris" texto={`Debe S/ ${saldo.toFixed(2)}`} />}
        </Fila>
        <Ionicons name="chevron-forward" size={24} color={C.verde} />
      </Fila>

      {!p.cancelado && p.paso > 0 && p.paso < ENTREGADO && (
        <View style={{ height: 8, backgroundColor: C.neutro, borderRadius: 99, overflow: "hidden" }}>
          <View style={{ width: `${(p.paso / (ENTREGADO - 1)) * 100}%`, height: "100%", backgroundColor: C.verde }} />
        </View>
      )}
    </Tarjeta>
  );
}
