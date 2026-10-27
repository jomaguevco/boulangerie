import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import FormPedido from "@/components/FormPedido";
import { Cargando, Pantalla } from "@/components/ui";

export default function EditarPedido() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [pedido, setPedido] = useState<Pedido | null>(null);

  useEffect(() => {
    supabase.from("pedidos").select("*, pedido_items(*)").eq("id", id).single().then(({ data }) => setPedido(data as Pedido));
  }, [id]);

  if (!pedido) return <Cargando />;
  return (
    <Pantalla titulo={`Corregir pedido #${pedido.id}`} volver={() => router.back()}>
      <FormPedido inicial={pedido} />
    </Pantalla>
  );
}
