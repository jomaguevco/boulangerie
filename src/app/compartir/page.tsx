"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import type { Pedido } from "@/lib/tipos";
import { subirAudio } from "@/lib/audios";
import { ENTREGADO } from "@/lib/pasos";
import { cuando } from "@/lib/fechas";
import FormPedido from "@/components/FormPedido";

/** Llega aquí cuando comparte un audio o un mensaje desde WhatsApp hacia la app. */
export default function Compartir() {
  const router = useRouter();
  const [audio, setAudio] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState("");
  const [texto, setTexto] = useState("");
  const [listo, setListo] = useState(false);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [nuevo, setNuevo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    (async () => {
      if ("caches" in window) {
        const cache = await caches.open("compartido");
        const a = await cache.match("/compartido/audio");
        if (a) {
          const blob = await a.blob();
          const nombre = decodeURIComponent(a.headers.get("x-nombre") ?? "audio.ogg");
          setAudio(new File([blob], nombre, { type: blob.type }));
          setAudioUrl(URL.createObjectURL(blob));
        }
        const t = await cache.match("/compartido/texto");
        if (t) setTexto(await t.text());
        await cache.delete("/compartido/audio");
        await cache.delete("/compartido/texto");
      }
      setListo(true);
    })();
    supabase.from("pedidos").select("*").eq("cancelado", false).lt("paso", ENTREGADO).order("fecha_entrega").limit(20)
      .then(({ data }) => setPedidos((data as Pedido[]) ?? []));
  }, []);

  async function guardarEn(p: Pedido) {
    setGuardando(true);
    if (audio) await subirAudio(p.id, audio, audio.name);
    if (texto) await supabase.from("pedidos").update({ notas: [p.notas, texto].filter(Boolean).join("\n") }).eq("id", p.id);
    router.push(`/pedido/${p.id}`);
  }

  if (!listo) return <div className="cargando">Recibiendo…</div>;
  if (!audio && !texto) {
    return <div className="tarjeta vacio"><span className="italica">No llegó nada</span>Vuelve a compartir el audio desde WhatsApp.</div>;
  }
  if (nuevo) {
    return (<><h1>Nuevo pedido</h1><FormPedido audioInicial={audio} textoInicial={texto} /></>);
  }

  return (
    <>
      <h1>{audio ? "🎧 Recibí un audio" : "💬 Recibí un mensaje"}</h1>
      {audioUrl && <audio controls src={audioUrl} style={{ width: "100%" }} />}
      {texto && <div className="tarjeta" style={{ whiteSpace: "pre-wrap" }}>{texto}</div>}

      <h2>¿De qué pedido es?</h2>
      <button className="btn btn-accion btn-grande" onClick={() => setNuevo(true)} disabled={guardando}>
        + Es un pedido nuevo
      </button>
      <div className="columna">
        {pedidos.map((p) => (
          <button key={p.id} className="tarjeta fila entre" onClick={() => guardarEn(p)} disabled={guardando}
            style={{ cursor: "pointer", fontFamily: "inherit", fontSize: 19, textAlign: "left" }}>
            <span><strong>{p.cliente_nombre}</strong> · <span className="suave">{cuando(p.fecha_entrega)}</span></span>
            <span style={{ color: "var(--pistache)", fontWeight: 600 }}>Guardar aquí ›</span>
          </button>
        ))}
      </div>
    </>
  );
}
