import { useCallback, useState } from "react";
import { View } from "react-native";
import { useFocusEffect } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import { capital, cuando, fechaLarga, hoy, sumarDias } from "@/lib/fechas";
import { ENTREGADO } from "@/lib/pasos";
import { T } from "@/lib/tema";
import TarjetaPedido from "@/components/TarjetaPedido";
import { Cargando, Etiqueta, Opciones, Pantalla, Titulo, Vacio } from "@/components/ui";

type Vista = "proximos" | "entregados" | "cancelados";

export default function Pedidos() {
  const [vista, setVista] = useState<Vista>("proximos");
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [recargando, setRecargando] = useState(false);

  const cargar = useCallback(async () => {
    let q = supabase.from("pedidos").select("*, pedido_items(*)");
    if (vista === "proximos") q = q.eq("cancelado", false).lt("paso", ENTREGADO).order("fecha_entrega").order("hora_entrega", { nullsFirst: false });
    if (vista === "entregados") q = q.eq("cancelado", false).gte("paso", ENTREGADO).gte("fecha_entrega", sumarDias(hoy(), -60)).order("fecha_entrega", { ascending: false });
    if (vista === "cancelados") q = q.eq("cancelado", true).order("fecha_entrega", { ascending: false }).limit(50);
    const { data } = await q;
    setPedidos((data as Pedido[]) ?? []);
  }, [vista]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  // Agrupa por día, como una agenda
  const dias: [string, Pedido[]][] = [];
  for (const p of pedidos ?? []) {
    const u = dias[dias.length - 1];
    if (u && u[0] === p.fecha_entrega) u[1].push(p);
    else dias.push([p.fecha_entrega, [p]]);
  }

  return (
    <Pantalla titulo="Pedidos" recargando={recargando} alRecargar={async () => { setRecargando(true); await cargar(); setRecargando(false); }}>
      <Opciones
        opciones={[{ v: "proximos", t: "Por hacer" }, { v: "entregados", t: "Entregados" }, { v: "cancelados", t: "Cancelados" }]}
        valor={vista}
        onCambio={(v) => { setPedidos(null); setVista(v); }}
      />
      {!pedidos ? <Cargando /> : dias.length === 0 ? (
        <Vacio titulo="Nada por aquí" texto="No hay pedidos en esta lista." />
      ) : dias.map(([fecha, lista]) => (
        <View key={fecha} style={{ gap: 10 }}>
          <View>
            <Etiqueta>{cuando(fecha)}</Etiqueta>
            <Titulo tam={T.titulo}>{capital(fechaLarga(fecha))}</Titulo>
          </View>
          {lista.map((p) => <TarjetaPedido key={p.id} p={p} />)}
        </View>
      ))}
    </Pantalla>
  );
}
