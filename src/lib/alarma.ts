// Alarma sonora del reloj del horno (no necesita archivos de audio).
let ctx: AudioContext | null = null;
let intervalo: ReturnType<typeof setInterval> | null = null;

/** Llamar al tocar un botón: los navegadores solo permiten sonido después de un toque. */
export function prepararSonido() {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!ctx && AC) ctx = new AC();
  ctx?.resume();
}

function pitido(t: number, frecuencia: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const vol = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = frecuencia;
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(0.6, t + 0.02);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  osc.connect(vol).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.4);
}

export function sonarAlarma() {
  prepararSonido();
  if (intervalo) return;
  const tocar = () => {
    if (!ctx) return;
    const t = ctx.currentTime;
    pitido(t, 880);
    pitido(t + 0.45, 1046);
    pitido(t + 0.9, 880);
    navigator.vibrate?.([400, 150, 400, 150, 400]);
  };
  tocar();
  intervalo = setInterval(tocar, 2200);
}

export function pararAlarma() {
  if (intervalo) clearInterval(intervalo);
  intervalo = null;
  navigator.vibrate?.(0);
}
