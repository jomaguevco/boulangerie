import { useCallback, useState } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import { capital, fechaLarga, hoy, sumarDias } from "@/lib/fechas";
import { ENTREGADO } from "@/lib/pasos";
import { C, T } from "@/lib/tema";
import TarjetaPedido from "@/components/TarjetaPedido";
import Logo from "@/components/Logo";
import { Boton, Cargando, Etiqueta, Fila, Pantalla, Texto, Titulo, Vacio } from "@/components/ui";

function saludo() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "America/Lima" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

function Seccion({ titulo, sub, pedidos, vacio, rojo }: { titulo: string; sub?: string; pedidos: Pedido[]; vacio?: string; rojo?: boolean }) {
  if (!pedidos.length && !vacio) return null;
  return (
    <View style={{ gap: 12 }}>
      <View>
        <Titulo tam={T.titulo} style={rojo ? { color: C.alerta } : undefined}>{titulo}</Titulo>
        {sub && <Texto suave>{sub}</Texto>}
      </View>
      {pedidos.length === 0 ? <Vacio titulo={vacio!} /> : pedidos.map((p) => <TarjetaPedido key={p.id} p={p} />)}
    </View>
  );
}

export default function Hoy() {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [recargando, setRecargando] = useState(false);
  const h = hoy();
  const manana = sumarDias(h, 1);

  const cargar = useCallback(async () => {
    const { data } = await supabase
      .from("pedidos")
      .select("*, pedido_items(*)")
      .eq("cancelado", false)
      .or(`paso.lt.${ENTREGADO},fecha_entrega.gte.${h}`)
      .order("fecha_entrega")
      .order("hora_entrega", { nullsFirst: false });
    setPedidos((data as Pedido[]) ?? []);
  }, [h]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  if (!pedidos) return <Cargando texto="Cargando pedidos…" />;

  const pendientes = pedidos.filter((p) => p.paso < ENTREGADO);
  const atrasados = pendientes.filter((p) => p.fecha_entrega < h);
  const deHoy = pedidos.filter((p) => p.fecha_entrega === h);
  const deManana = pendientes.filter((p) => p.fecha_entrega === manana);
  const proximos = pendientes.filter((p) => p.fecha_entrega > manana).slice(0, 5);
  const nHoy = deHoy.filter((p) => p.paso < ENTREGADO).length;

  return (
    <Pantalla recargando={recargando} alRecargar={async () => { setRecargando(true); await cargar(); setRecargando(false); }}>
      <Fila style={{ gap: 14, flexWrap: "nowrap" }}>
        <Logo tam={52} />
        <View style={{ flex: 1 }}>
          <Etiqueta>{saludo()}</Etiqueta>
          <Titulo tam={T.grande}>Hoy es {capital(fechaLarga(h))}</Titulo>
        </View>
      </Fila>

      <View style={{ backgroundColor: nHoy ? C.accionClaro : C.panel, borderRadius: 14, padding: 16 }}>
        <Texto negrita tam={T.medio} color={nHoy ? C.accionOscuro : C.verdeOscuro}>
          {nHoy === 0 ? "No tienes entregas pendientes para hoy" : nHoy === 1 ? "Tienes 1 pedido para entregar hoy" : `Tienes ${nHoy} pedidos para entregar hoy`}
        </Texto>
      </View>

      <Boton grande icono="add-circle-outline" texto="Anotar pedido nuevo" onPress={() => router.push("/nuevo")} />

      <Seccion rojo titulo="Se pasó la fecha" sub="Márcalos como entregados o cámbiales la fecha." pedidos={atrasados} />
      <Seccion titulo="Para entregar HOY" pedidos={deHoy} vacio="Nada para hoy" />
      <Seccion titulo="Para MAÑANA" sub={capital(fechaLarga(manana))} pedidos={deManana} vacio="Nada para mañana todavía" />
      <Seccion titulo="Más adelante" sub="Todavía no hay que hacerlos" pedidos={proximos} />
    </Pantalla>
  );
}
