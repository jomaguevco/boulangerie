"use client";

import { use, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import FormPedido from "@/components/FormPedido";

export default function EditarPedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [pedido, setPedido] = useState<Pedido | null>(null);

  useEffect(() => {
    supabase.from("pedidos").select("*, pedido_items(*)").eq("id", id).single()
      .then(({ data }) => setPedido(data as Pedido));
  }, [id]);

  if (!pedido) return <div className="cargando">Cargando…</div>;
  return (
    <>
      <h1>Corregir pedido</h1>
      <FormPedido inicial={pedido} />
    </>
  );
}
