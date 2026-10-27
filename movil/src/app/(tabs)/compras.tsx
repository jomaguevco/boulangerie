import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Compra } from "@/lib/tipos";
import { C, T } from "@/lib/tema";
import { Boton, Campo, Cargando, Pantalla, Tarjeta, Texto, Titulo, Vacio } from "@/components/ui";

type CompraConPedido = Compra & { pedidos: { cliente_nombre: string } | null };

function Item({ c, marcar }: { c: CompraConPedido; marcar: (c: Compra) => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: c.comprado }}
      onPress={() => marcar(c)}
      style={{ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.linea }}
    >
      <Ionicons name={c.comprado ? "checkbox" : "square-outline"} size={34} color={c.comprado ? C.verde : C.gris} />
      <View style={{ flex: 1 }}>
        <Texto tam={T.medio} style={c.comprado ? { textDecorationLine: "line-through", color: C.gris } : undefined}>{c.texto}</Texto>
        {c.pedidos && c.pedido_id && (
          <Texto suave tam={T.chico}>para el pedido de {c.pedidos.cliente_nombre}</Texto>
        )}
      </View>
      {c.pedido_id && (
        <Pressable accessibilityLabel="Ver pedido" hitSlop={10} onPress={() => router.push(`/pedido/${c.pedido_id}`)}>
          <Ionicons name="open-outline" size={22} color={C.verde} />
        </Pressable>
      )}
    </Pressable>
  );
}

export default function Compras() {
  const [lista, setLista] = useState<CompraConPedido[] | null>(null);
  const [texto, setTexto] = useState("");

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("compras").select("*, pedidos(cliente_nombre)").order("comprado").order("created_at");
    setLista((data as CompraConPedido[]) ?? []);
  }, []);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  async function agregar() {
    if (!texto.trim()) return;
    await supabase.from("compras").insert({ texto: texto.trim() });
    setTexto("");
    cargar();
  }

  async function marcar(c: Compra) {
    setLista((l) => l?.map((x) => (x.id === c.id ? { ...x, comprado: !c.comprado } : x)) ?? null);
    await supabase.from("compras").update({ comprado: !c.comprado }).eq("id", c.id);
  }

  async function limpiar() {
    await supabase.from("compras").delete().eq("comprado", true);
    cargar();
  }

  const faltan = lista?.filter((c) => !c.comprado) ?? [];
  const listos = lista?.filter((c) => c.comprado) ?? [];

  return (
    <Pantalla titulo="Lista de compras" subtitulo="Lo que falta comprar para los pedidos">
      <Tarjeta>
        <Campo etiqueta="¿Qué hay que comprar?" value={texto} onChangeText={setTexto} placeholder="Ej.: 2 kg de azúcar" onSubmitEditing={agregar} returnKeyType="done" />
        <Boton icono="add" texto="Anotar" onPress={agregar} />
      </Tarjeta>

      {!lista ? <Cargando /> : (
        <>
          {faltan.length === 0 ? <Vacio icono="checkmark-done-outline" titulo="¡Todo comprado!" texto="No falta nada." /> : (
            <Tarjeta style={{ paddingVertical: 4 }}>{faltan.map((c) => <Item key={c.id} c={c} marcar={marcar} />)}</Tarjeta>
          )}
          {listos.length > 0 && (
            <View style={{ gap: 10 }}>
              <Titulo tam={T.titulo}>Ya comprado</Titulo>
              <Tarjeta style={{ paddingVertical: 4 }}>{listos.map((c) => <Item key={c.id} c={c} marcar={marcar} />)}</Tarjeta>
              <Boton variante="blanco" icono="trash-outline" texto="Borrar lo ya comprado" onPress={limpiar} />
            </View>
          )}
        </>
      )}
    </Pantalla>
  );
}
