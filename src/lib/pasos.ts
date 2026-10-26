// Los pasos de su trabajo, en el mismo orden en que ella lo hace.
export const PASOS = [
  { n: 0, corto: "Por empezar", accion: "Empezar pedido", icono: "📝" },
  { n: 1, corto: "Comprar", accion: "Ya compré lo que faltaba", icono: "🛒", ayuda: "Revisa si te falta algo y cómpralo" },
  { n: 2, corto: "Batir", accion: "Ya está batido", icono: "🥣", ayuda: "Prepara la mezcla en la batidora" },
  { n: 3, corto: "Hornear", accion: "Ya salió del horno", icono: "🔥", ayuda: "Pon el keke al horno y activa el reloj" },
  { n: 4, corto: "Enfriar y chantilly", accion: "Ya se enfrió y tengo el chantilly", icono: "❄️", ayuda: "Deja enfriar el keke y bate el chantilly" },
  { n: 5, corto: "Armar", accion: "Ya está armada", icono: "🎂", ayuda: "Arma y decora la torta" },
  { n: 6, corto: "Listo", accion: "Ya lo entregué", icono: "📦", ayuda: "Listo para entregar" },
  { n: 7, corto: "Entregado", accion: "", icono: "✅" },
] as const;

export const ENTREGADO = 7;
