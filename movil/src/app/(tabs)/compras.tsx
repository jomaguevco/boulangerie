import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Compra } from "@/lib/tipos";
import { C, T } from "@/lib/tema";
import { cantidadLegible, ingredientesDeLaSemana, type Necesario } from "@/lib/ingredientes";
import { Aviso, Boton, Campo, Cargando, Etiqueta, Pantalla, Separador, Tarjeta, Texto, Titulo, Vacio } from "@/components/ui";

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
  const [necesarios, setNecesarios] = useState<{ lista: Necesario[]; sinReceta: string[] } | null>(null);
  const [agregados, setAgregados] = useState(0);

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("compras").select("*, pedidos(cliente_nombre)").order("comprado").order("created_at");
    setLista((data as CompraConPedido[]) ?? []);
    setNecesarios(await ingredientesDeLaSemana());
  }, []);

  const textoDe = (n: Necesario) => `${n.nombre}: ${cantidadLegible(n.cantidad, n.unidad)}`;

  async function agregarTodo() {
    const pendientes = new Set((lista ?? []).filter((c) => !c.comprado).map((c) => c.texto));
    const nuevos = (necesarios?.lista ?? []).map(textoDe).filter((t) => !pendientes.has(t));
    if (nuevos.length) await supabase.from("compras").insert(nuevos.map((t) => ({ texto: t })));
    setAgregados(nuevos.length || -1);
    cargar();
  }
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

      {necesarios && (necesarios.lista.length > 0 || necesarios.sinReceta.length > 0) && (
        <Tarjeta acento={C.verde}>
          <Etiqueta>Para los pedidos de esta semana</Etiqueta>
          <Titulo tam={T.titulo}>Vas a necesitar</Titulo>
          {necesarios.lista.map((n) => (
            <View key={n.nombre + n.unidad} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.linea }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                <Texto tam={T.medio} style={{ flex: 1 }}>{n.nombre}</Texto>
                <Texto negrita tam={T.medio} color={C.verde}>{cantidadLegible(n.cantidad, n.unidad)}</Texto>
              </View>
              <Texto suave tam={14}>para {n.clientas.join(", ")}</Texto>
            </View>
          ))}
          {necesarios.lista.length > 0 && (
            <Boton variante="verde" icono="cart-outline" texto="Agregar todo a la lista" onPress={agregarTodo} />
          )}
          {agregados !== 0 && (
            <Aviso tono="verde" icono="checkmark-circle-outline">
              {agregados > 0 ? `Listo: agregué ${agregados} cosa${agregados === 1 ? "" : "s"} a la lista.` : "Ya estaba todo en la lista."}
            </Aviso>
          )}
          {necesarios.sinReceta.length > 0 && (
            <>
              <Separador />
              <Texto suave tam={15}>
                Sin ingredientes anotados: {necesarios.sinReceta.join(", ")}. Agrégalos en «Más → Productos y precios» para que se sumen solos.
              </Texto>
            </>
          )}
        </Tarjeta>
      )}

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
