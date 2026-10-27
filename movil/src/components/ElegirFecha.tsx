import { useState } from "react";
import { View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { capital, faltan, fechaLarga, hora, hoy, sumarDias } from "@/lib/fechas";
import { Aviso, Boton, Opciones, Texto } from "./ui";

const HORAS = [
  { v: "09:00", t: "9 a. m." },
  { v: "11:00", t: "11 a. m." },
  { v: "13:00", t: "1 p. m." },
  { v: "15:00", t: "3 p. m." },
  { v: "17:00", t: "5 p. m." },
  { v: "19:00", t: "7 p. m." },
];

function aISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Botones grandes para el día y la hora, y la fecha escrita completa para confirmar. */
export default function ElegirFecha({ fecha, setFecha, horaV, setHora, avisoDia }: {
  fecha: string; setFecha: (f: string) => void; horaV: string; setHora: (h: string) => void;
  /** Aviso que se muestra justo debajo de la fecha (por ejemplo, si el día ya está cargado). */
  avisoDia?: React.ReactNode;
}) {
  const [calendario, setCalendario] = useState(false);
  const [reloj, setReloj] = useState(false);
  const h = hoy();
  const rapidas = [
    { v: h, t: "Hoy" },
    { v: sumarDias(h, 1), t: "Mañana" },
    { v: sumarDias(h, 2), t: "Pasado mañana" },
  ];
  const otra = !!fecha && !rapidas.some((r) => r.v === fecha);

  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <Texto negrita tam={16}>¿Para qué día es?</Texto>
        <Opciones opciones={rapidas} valor={fecha} onCambio={setFecha} />
        <Boton
          variante={otra ? "verde" : "blanco"}
          icono="calendar-outline"
          texto={otra ? `Otro día: ${fechaLarga(fecha)}` : "Elegir otro día en el calendario"}
          onPress={() => setCalendario(true)}
        />
        {calendario && (
          <DateTimePicker
            value={fecha ? new Date(fecha + "T12:00:00") : new Date()}
            mode="date"
            minimumDate={new Date()}
            onChange={(e, d) => { setCalendario(false); if (e.type === "set" && d) setFecha(aISO(d)); }}
          />
        )}
      </View>

      {!!fecha && (
        <Aviso icono="calendar" tono="verde">
          <Texto negrita tam={20} color="#2F4A28">{capital(fechaLarga(fecha))}</Texto>
          <Texto color="#2F4A28">{faltan(fecha)}</Texto>
        </Aviso>
      )}
      {!!fecha && avisoDia}

      <View style={{ gap: 8 }}>
        <Texto negrita tam={16}>¿A qué hora lo recogen? <Texto suave tam={14}>(si sabes)</Texto></Texto>
        <Opciones opciones={HORAS} valor={horaV} onCambio={(v) => setHora(v === horaV ? "" : v)} />
        <Boton
          variante={horaV && !HORAS.some((x) => x.v === horaV) ? "verde" : "blanco"}
          icono="time-outline"
          chico
          texto={horaV && !HORAS.some((x) => x.v === horaV) ? `Otra hora: ${hora(horaV)}` : "Otra hora"}
          onPress={() => setReloj(true)}
        />
        {reloj && (
          <DateTimePicker
            value={new Date(`2000-01-01T${horaV || "12:00"}:00`)}
            mode="time"
            is24Hour={false}
            onChange={(e, d) => {
              setReloj(false);
              if (e.type === "set" && d) setHora(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
            }}
          />
        )}
      </View>
    </View>
  );
}
