import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import FormPedido from "@/components/FormPedido";
import { Pantalla } from "@/components/ui";

export default function Nuevo() {
  // Cada vez que se entra a la pestaña, el formulario empieza en blanco.
  const [clave, setClave] = useState(0);
  useFocusEffect(useCallback(() => { setClave((k) => k + 1); }, []));
  return (
    <Pantalla key={clave} titulo="Nuevo pedido" subtitulo="Llena los 5 pasos y toca «Confirmar pedido»">
      <FormPedido alGuardar={() => setClave((k) => k + 1)} />
    </Pantalla>
  );
}
