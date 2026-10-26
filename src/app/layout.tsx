import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, DM_Sans } from "next/font/google";
import Shell from "@/components/Shell";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-dmsans",
});

export const metadata: Metadata = {
  title: "Boulangerie",
  description: "Pedidos de la pastelería, fáciles y sin olvidos",
  appleWebApp: { capable: true, title: "Boulangerie", statusBarStyle: "default" },
  icons: { icon: "/icono-192.png", apple: "/icono-180.png" },
};

export const viewport: Viewport = {
  themeColor: "#FAF7F0",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${cormorant.variable} ${dmSans.variable}`}>
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
