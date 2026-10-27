import { useCallback, useState } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import type { Producto } from "@/lib/tipos";
import { C, T } from "@/lib/tema";
import { Boton, Campo, Cargando, Dialogo, Fila, Opciones, Pantalla, Tarjeta, Texto, Titulo } from "@/components/ui";

const VACIO = { nombre: "", categoria: "Tortas", precio: "" };

export default function Productos() {
  const [lista, setLista] = useState<Producto[] | null>(null);
  const [editando, setEditando] = useState<number | "nuevo" | null>(null);
  const [form, setForm] = useState(VACIO);

  const cargar = useCallback(async () => {
    const { data } = await supabase.from("productos").select("*").eq("activo", true).order("categoria").order("nombre");
    setLista((data as Producto[]) ?? []);
  }, []);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const categorias = Array.from(new Set(["Tortas", "Tartas", "Postres", ...(lista ?? []).map((p) => p.categoria)]));

  function abrir(p?: Producto) {
    setEditando(p ? p.id : "nuevo");
    setForm(p ? { nombre: p.nombre, categoria: p.categoria, precio: String(p.precio) } : VACIO);
  }

  async function guardar() {
    if (!form.nombre.trim()) return;
    const datos = { nombre: form.nombre.trim(), categoria: form.categoria, precio: Number(form.precio.replace(",", ".")) || 0 };
    if (editando === "nuevo") await supabase.from("productos").insert(datos);
    else await supabase.from("productos").update(datos).eq("id", editando!);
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
                <Texto negrita tam={T.medio} style={{ flex: 1 }}>{p.nombre}</Texto>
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
        <Boton grande icono="checkmark" texto="Guardar" onPress={guardar} />
        <Boton variante="blanco" texto="Cancelar" onPress={() => setEditando(null)} />
        {editando !== "nuevo" && <Boton variante="peligro" icono="eye-off-outline" texto="Ya no vendo este producto" onPress={quitar} />}
      </Dialogo>
    </Pantalla>
  );
}
