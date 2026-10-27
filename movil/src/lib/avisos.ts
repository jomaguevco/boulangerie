// Avisos que programa el propio celular: suenan aunque esté bloqueado y sin internet.
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "./supabase";
import { hoy } from "./fechas";
import { ENTREGADO } from "./pasos";

const CANAL_ALARMA = "alarma-horno";
const CANAL_RECORDATORIO = "recordatorios";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function prepararAvisos() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CANAL_ALARMA, {
      name: "Reloj del horno",
      importance: Notifications.AndroidImportance.MAX,
      sound: "default",
      vibrationPattern: [0, 600, 250, 600, 250, 600],
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
    });
    await Notifications.setNotificationChannelAsync(CANAL_RECORDATORIO, {
      name: "Recordatorios de entregas",
      importance: Notifications.AndroidImportance.HIGH,
      sound: "default",
      vibrationPattern: [0, 300, 150, 300],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
  const actual = await Notifications.getPermissionsAsync();
  if (!actual.granted && actual.canAskAgain) await Notifications.requestPermissionsAsync();
}

export async function avisosPermitidos() {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** Hora de Lima (UTC-5, sin horario de verano) para una fecha YYYY-MM-DD. */
function enLima(fecha: string, hhmm: string) {
  return new Date(`${fecha}T${hhmm}:00-05:00`);
}

function sumarUnDia(fecha: string, dias: number) {
  const d = new Date(fecha + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

type PedidoAviso = {
  id: number;
  cliente_nombre: string;
  fecha_entrega: string;
  hora_entrega: string | null;
  descripcion: string | null;
  timer_fin: string | null;
  timer_nombre: string | null;
  pedido_items: { nombre: string; cantidad: number }[];
};

function resumen(p: PedidoAviso) {
  const items = p.pedido_items.map((i) => (i.cantidad > 1 ? `${i.cantidad} × ${i.nombre}` : i.nombre));
  if (p.descripcion) items.push(p.descripcion);
  return items.join(", ");
}

function hora12(h: string | null) {
  if (!h) return "";
  const [hh, mm] = h.split(":").map(Number);
  return ` a las ${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "a. m." : "p. m."}`;
}

/**
 * Vuelve a programar todos los avisos a partir de los pedidos guardados.
 * Se llama al abrir la app y después de cada cambio, así los cambios de fecha nunca dejan avisos viejos.
 */
export async function sincronizarAvisos() {
  try {
    const { data, error } = await supabase
      .from("pedidos")
      .select("id, cliente_nombre, fecha_entrega, hora_entrega, descripcion, timer_fin, timer_nombre, pedido_items(nombre, cantidad)")
      .eq("cancelado", false)
      .lt("paso", ENTREGADO)
      .gte("fecha_entrega", sumarUnDia(hoy(), -1));
    if (error || !data) return;

    await Notifications.cancelAllScheduledNotificationsAsync();
    const ahora = Date.now();

    for (const p of data as PedidoAviso[]) {
      const que = resumen(p);
      const diaAntes = enLima(sumarUnDia(p.fecha_entrega, -1), "19:00");
      if (diaAntes.getTime() > ahora) {
        await Notifications.scheduleNotificationAsync({
          identifier: `manana-${p.id}`,
          content: {
            title: `Mañana entregas a ${p.cliente_nombre}`,
            body: `${que}${hora12(p.hora_entrega)}. ¿Te falta comprar algo?`,
            data: { url: `/pedido/${p.id}` },
            sound: "default",
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: diaAntes, channelId: CANAL_RECORDATORIO },
        });
      }
      const mismoDia = enLima(p.fecha_entrega, "07:00");
      if (mismoDia.getTime() > ahora) {
        await Notifications.scheduleNotificationAsync({
          identifier: `hoy-${p.id}`,
          content: {
            title: `HOY entregas a ${p.cliente_nombre}`,
            body: `${que}${hora12(p.hora_entrega)}`,
            data: { url: `/pedido/${p.id}` },
            sound: "default",
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: mismoDia, channelId: CANAL_RECORDATORIO },
        });
      }
      if (p.timer_fin && Date.parse(p.timer_fin) > ahora) await programarReloj(p.id, p.cliente_nombre, p.timer_nombre, p.timer_fin);
    }
  } catch {
    // Sin internet: se quedan los avisos que ya estaban programados.
  }
}

export async function programarReloj(id: number, cliente: string, nombre: string | null, fin: string) {
  await Notifications.cancelScheduledNotificationAsync(`reloj-${id}`).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: `reloj-${id}`,
    content: {
      title: `¡Ya es hora! ${nombre ?? "Horno"}`,
      body: `Pedido de ${cliente}`,
      data: { url: `/pedido/${id}` },
      sound: "default",
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(fin), channelId: CANAL_ALARMA, delivery: "alarmClock" },
  });
}

export async function quitarReloj(id: number) {
  await Notifications.cancelScheduledNotificationAsync(`reloj-${id}`).catch(() => {});
}
