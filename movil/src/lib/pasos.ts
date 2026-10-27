import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";

type Icono = ComponentProps<typeof Ionicons>["name"];

// Los pasos de su trabajo, en el mismo orden en que ella lo hace.
export const PASOS: { n: number; corto: string; accion: string; icono: Icono; ayuda?: string }[] = [
  { n: 0, corto: "Por empezar", accion: "Empezar este pedido", icono: "document-text-outline" },
  { n: 1, corto: "Comprar", accion: "Ya compré lo que faltaba", icono: "cart-outline", ayuda: "Revisa si te falta algo y anótalo en la lista de compras." },
  { n: 2, corto: "Batir", accion: "Ya está batido", icono: "color-filter-outline", ayuda: "Prepara la mezcla en la batidora." },
  { n: 3, corto: "Hornear", accion: "Ya salió del horno", icono: "flame-outline", ayuda: "Pon el keke al horno y activa el reloj aquí abajo." },
  { n: 4, corto: "Enfriar y chantilly", accion: "Ya se enfrió y tengo el chantilly", icono: "snow-outline", ayuda: "Deja enfriar el keke y mientras bate el chantilly." },
  { n: 5, corto: "Armar", accion: "Ya está armada", icono: "layers-outline", ayuda: "Arma y decora la torta." },
  { n: 6, corto: "Listo", accion: "Ya lo entregué", icono: "cube-outline", ayuda: "Está listo. Márcalo cuando lo entregues." },
  { n: 7, corto: "Entregado", accion: "", icono: "checkmark-circle-outline" },
];

export const ENTREGADO = 7;
