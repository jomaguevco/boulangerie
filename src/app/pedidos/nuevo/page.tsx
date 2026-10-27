"use client";

import FormPedido from "@/components/FormPedido";
import { Cabecera } from "@/components/ui";

export default function NuevoPedido() {
  return (
    <>
      <Cabecera titulo="Nuevo pedido" descripcion="Registra un pedido desde el panel. Aparecerá también en la app del celular." migas={{ href: "/pedidos", texto: "Pedidos" }} />
      <FormPedido />
    </>
  );
}
