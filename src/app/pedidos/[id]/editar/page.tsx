"use client";

import { use, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import FormPedido from "@/components/FormPedido";
import { Cabecera, MensajeError } from "@/components/ui";

export default function EditarPedido({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [p, setP] = useState<Pedido | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.from("pedidos").select("*, pedido_items(*)").eq("id", id).single()
      .then(({ data, error }) => (error ? setError(error.message) : setP(data as Pedido)));
  }, [id]);

  return (
    <>
      <Cabecera titulo={`Editar pedido #${id}`} descripcion="Si cambias la fecha u hora, el cambio queda en el historial del pedido." migas={{ href: `/pedidos/${id}`, texto: `Pedido #${id}` }} />
      {error ? <MensajeError>No se encontró el pedido: {error}</MensajeError> : !p ? <div className="cargando">Cargando…</div> : <FormPedido inicial={p} />}
    </>
  );
}
