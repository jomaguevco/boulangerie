import { useCallback, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Ingrediente, Producto } from "@/lib/tipos";
import { UNIDADES } from "@/lib/ingredientes";
import { C, F, R, T } from "@/lib/tema";
import { Boton, Campo, Cargando, Dialogo, Etiqueta, Fila, Opciones, Pantalla, Separador, Tarjeta, Texto, Titulo } from "@/components/ui";

const VACIO = { nombre: "", categoria: "Tortas", precio: "" };

// En el formulario la cantidad se guarda como texto para poder escribir "0.5" sin que se borre.
type IngLocal = { nombre: string; cantidad: string; unidad: string };

export default function Productos() {
  const [lista, setLista] = useState<Producto[] | null>(null);
  const [editando, setEditando] = useState<number | "nuevo" | null>(null);
  const [form, setForm] = useState(VACIO);
  const [ings, setIngs] = useState<IngLocal[]>([]);
  const [conReceta, setConReceta] = useState<Set<number>>(new Set());

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("productos").select("*").eq("activo", true).order("categoria").order("nombre");
    setLista((data as Producto[]) ?? []);
    const { data: i } = await supabase.from("producto_ingredientes").select("producto_id");
    setConReceta(new Set(((i as { producto_id: number }[]) ?? []).map((x) => x.producto_id)));
  }, []);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const categorias = Array.from(new Set(["Tortas", "Tartas", "Postres", ...(lista ?? []).map((p) => p.categoria)]));

  async function abrir(p?: Producto) {
    setEditando(p ? p.id : "nuevo");
    setForm(p ? { nombre: p.nombre, categoria: p.categoria, precio: String(p.precio) } : VACIO);
    setIngs([]);
    if (p) {
      const { data } = await supabase.from("producto_ingredientes").select("*").eq("producto_id", p.id).order("id");
      setIngs(((data as Ingrediente[]) ?? []).map((i) => ({ nombre: i.nombre, cantidad: String(i.cantidad), unidad: i.unidad })));
    }
  }

  function cambiarIng(k: number, cambio: Partial<IngLocal>) {
    setIngs((x) => x.map((i, j) => (j === k ? { ...i, ...cambio } : i)));
  }

  async function guardar() {
    if (!form.nombre.trim()) return;
    const datos = { nombre: form.nombre.trim(), categoria: form.categoria, precio: Number(form.precio.replace(",", ".")) || 0 };
    let id = editando as number;
    if (editando === "nuevo") {
      const { data } = await supabase.from("productos").insert(datos).select("id").single();
      id = data!.id;
    } else await supabase.from("productos").update(datos).eq("id", id);
    // Los ingredientes se reemplazan completos
    await supabase.from("producto_ingredientes").delete().eq("producto_id", id);
    const validos = ings
      .map((i) => ({ nombre: i.nombre.trim(), cantidad: Number(i.cantidad.replace(",", ".")) || 0, unidad: i.unidad }))
      .filter((i) => i.nombre && i.cantidad > 0);
    if (validos.length) {
      await supabase.from("producto_ingredientes").insert(validos.map((i) => ({ producto_id: id, ...i })));
    }
    setEditando(null);
    cargar();
  }

  async function quitar() {
    await supabase.from("productos").update({ activo: false }).eq("id", editando!);
    setEditando(null);
    cargar();
  }

  return (
    <Pantalla titulo="Productos y precios" volver={() => router.back()}>
      <Boton icono="add" texto="Agregar producto" onPress={() => abrir()} />
      {!lista ? <Cargando /> : categorias.filter((c) => lista.some((p) => p.categoria === c)).map((c) => (
        <View key={c} style={{ gap: 10 }}>
          <Titulo tam={T.titulo}>{c}</Titulo>
          {lista.filter((p) => p.categoria === c).map((p) => (
            <Tarjeta key={p.id} onPress={() => abrir(p)}>
              <Fila entre style={{ flexWrap: "nowrap" }}>
                <View style={{ flex: 1 }}>
                  <Texto negrita tam={T.medio}>{p.nombre}</Texto>
                  {!conReceta.has(p.id) && <Texto suave tam={14}>Sin ingredientes</Texto>}
                </View>
                <Texto negrita tam={T.medio} color={C.verde}>S/ {Number(p.precio).toFixed(2)}</Texto>
                <Ionicons name="create-outline" size={22} color={C.gris} />
              </Fila>
            </Tarjeta>
          ))}
        </View>
      ))}

      <Dialogo visible={editando !== null} onCerrar={() => setEditando(null)}>
        <Titulo>{editando === "nuevo" ? "Nuevo producto" : "Cambiar producto"}</Titulo>
        <Campo etiqueta="Nombre" value={form.nombre} onChangeText={(v) => setForm({ ...form, nombre: v })} placeholder="Ej.: Torta de fresa 1 kg" />
        <Campo etiqueta="Precio (S/)" value={form.precio} onChangeText={(v) => setForm({ ...form, precio: v })} keyboardType="decimal-pad" />
        <Texto negrita tam={16}>Tipo</Texto>
        <Opciones opciones={categorias.map((c) => ({ v: c, t: c }))} valor={form.categoria} onCambio={(v) => setForm({ ...form, categoria: v })} />
        <Separador />
        <Etiqueta>Ingredientes para 1 unidad</Etiqueta>
        <Texto suave tam={15}>Así la lista de compras se arma sola con los pedidos de la semana.</Texto>
        {ings.map((i, k) => (
          <View key={k} style={{ gap: 8, backgroundColor: C.blanco, borderRadius: R.tarjeta, padding: 12, borderWidth: 1, borderColor: C.linea }}>
            <Fila style={{ flexWrap: "nowrap" }}>
              <TextInput value={i.nombre} onChangeText={(v) => cambiarIng(k, { nombre: v })} placeholder="Ej.: Harina"
                placeholderTextColor="#9A958C" style={[estIng, { flex: 2 }]} />
              <TextInput value={i.cantidad} onChangeText={(v) => cambiarIng(k, { cantidad: v })}
                placeholder="250" keyboardType="decimal-pad" placeholderTextColor="#9A958C" style={[estIng, { flex: 1 }]} />
              <Pressable accessibilityLabel="Quitar ingrediente" hitSlop={8} onPress={() => setIngs((x) => x.filter((_, j) => j !== k))}>
                <Ionicons name="trash-outline" size={24} color={C.alerta} />
              </Pressable>
            </Fila>
            <Opciones opciones={UNIDADES.map((u) => ({ v: u, t: u }))} valor={i.unidad} onCambio={(u) => cambiarIng(k, { unidad: u })} />
          </View>
        ))}
        <Boton variante="blanco" icono="add" texto="Agregar ingrediente" onPress={() => setIngs((x) => [...x, { nombre: "", cantidad: "", unidad: "g" }])} />
        <Separador />
        <Boton grande icono="checkmark" texto="Guardar" onPress={guardar} />
        <Boton variante="blanco" texto="Cancelar" onPress={() => setEditando(null)} />
        {editando !== "nuevo" && <Boton variante="peligro" icono="eye-off-outline" texto="Ya no vendo este producto" onPress={quitar} />}
      </Dialogo>
    </Pantalla>
  );
}

const estIng = {
  fontFamily: F.normal, fontSize: 18, color: C.texto, backgroundColor: C.fondo,
  borderWidth: 1.5, borderColor: C.linea, borderRadius: R.boton, paddingHorizontal: 12, minHeight: 50,
};
