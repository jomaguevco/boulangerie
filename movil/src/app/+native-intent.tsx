// Cuando WhatsApp comparte algo, Android abre la app con un enlace "dataUrl=...".
// Lo mandamos a la pantalla que pregunta a qué pedido pertenece.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  if (path.includes("dataUrl=")) return "/compartir";
  return path;
}
