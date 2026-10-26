import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Boulangerie",
    short_name: "Boulangerie",
    description: "Pedidos de la pastelería, fáciles y sin olvidos",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF7F0",
    theme_color: "#FAF7F0",
    lang: "es",
    // Permite elegir "Boulangerie" al compartir un audio o mensaje desde WhatsApp
    share_target: {
      action: "/compartir",
      method: "post",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [{ name: "audio", accept: ["audio/*", ".opus", ".ogg", ".m4a", ".mp3", ".aac"] }],
      },
    },
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
