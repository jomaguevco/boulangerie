import type { ComponentProps, ReactNode } from "react";
import {
  ActivityIndicator, Modal, Pressable, RefreshControl, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { C, ESPACIO, F, R, T } from "@/lib/tema";

export type Icono = ComponentProps<typeof Ionicons>["name"];

// ─── Texto ────────────────────────────────────────────────────────────────
export function Texto({ children, style, suave, negrita, tam = T.base, color, numberOfLines }: {
  children: ReactNode; style?: StyleProp<TextStyle>; suave?: boolean; negrita?: boolean; tam?: number; color?: string; numberOfLines?: number;
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ fontFamily: negrita ? F.negrita : F.normal, fontSize: tam, lineHeight: Math.round(tam * 1.35), color: color ?? (suave ? C.gris : C.texto) }, style]}
    >
      {children}
    </Text>
  );
}

export function Titulo({ children, tam = T.grande, style }: { children: ReactNode; tam?: number; style?: StyleProp<TextStyle> }) {
  return <Texto negrita tam={tam} style={style}>{children}</Texto>;
}

/** Etiqueta pequeña en mayúsculas, como en la maqueta */
export function Etiqueta({ children, color = C.verde }: { children: ReactNode; color?: string }) {
  return (
    <Text style={{ fontFamily: F.negrita, fontSize: 13, letterSpacing: 1.4, textTransform: "uppercase", color }}>{children}</Text>
  );
}

// ─── Botones ──────────────────────────────────────────────────────────────
type Variante = "accion" | "suave" | "blanco" | "peligro" | "verde";
const VARIANTES: Record<Variante, { fondo: string; texto: string; borde: string }> = {
  accion: { fondo: C.accion, texto: C.texto, borde: C.accion },
  verde: { fondo: C.verde, texto: C.blanco, borde: C.verde },
  suave: { fondo: C.panel, texto: C.verdeOscuro, borde: C.borde },
  blanco: { fondo: C.blanco, texto: C.texto, borde: C.linea },
  peligro: { fondo: C.blanco, texto: C.alerta, borde: "#E8B4AE" },
};

export function Boton({ texto, onPress, variante = "accion", icono, grande, chico, deshabilitado, cargando, style }: {
  texto: string; onPress?: () => void; variante?: Variante; icono?: Icono; grande?: boolean; chico?: boolean;
  deshabilitado?: boolean; cargando?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const v = VARIANTES[variante];
  const alto = grande ? 64 : chico ? 46 : 56;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      disabled={deshabilitado || cargando}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: alto, paddingHorizontal: chico ? 16 : 22, borderRadius: R.boton,
          backgroundColor: v.fondo, borderWidth: 1, borderColor: v.borde,
          flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
          opacity: deshabilitado ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {cargando ? <ActivityIndicator color={v.texto} /> : icono ? <Ionicons name={icono} size={grande ? 26 : 22} color={v.texto} /> : null}
      <Text style={{ fontFamily: F.negrita, fontSize: grande ? T.medio : chico ? 16 : T.base, color: v.texto, textAlign: "center", flexShrink: 1 }}>
        {texto}
      </Text>
    </Pressable>
  );
}

// ─── Contenedores ─────────────────────────────────────────────────────────
export function Tarjeta({ children, style, onPress, acento }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; acento?: string }) {
  const base: ViewStyle = {
    backgroundColor: C.blanco, borderRadius: R.tarjeta, borderWidth: 1, borderColor: C.linea, padding: ESPACIO, gap: 10,
    borderLeftWidth: acento ? 6 : 1, borderLeftColor: acento ?? C.linea,
    shadowColor: "#2B2A28", shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, { opacity: pressed ? 0.88 : 1 }, style]}>
      {children}
    </Pressable>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: C.panel, borderRadius: R.tarjeta, padding: ESPACIO, gap: 12 }, style]}>{children}</View>;
}

export function Fila({ children, style, entre }: { children: ReactNode; style?: StyleProp<ViewStyle>; entre?: boolean }) {
  return <View style={[{ flexDirection: "row", alignItems: "center", gap: 10, justifyContent: entre ? "space-between" : "flex-start", flexWrap: "wrap" }, style]}>{children}</View>;
}

/** Pantalla con encabezado fijo y contenido desplazable */
export function Pantalla({ titulo, subtitulo, children, volver, derecha, recargando, alRecargar, sinScroll }: {
  titulo?: string; subtitulo?: string; children: ReactNode; volver?: () => void; derecha?: ReactNode;
  recargando?: boolean; alRecargar?: () => void; sinScroll?: boolean;
}) {
  const cuerpo = <View style={{ padding: ESPACIO, gap: 18, paddingBottom: 40 }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: C.fondo }}>
      {(titulo || volver) && (
        <View style={est.encabezado}>
          {volver && (
            <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={volver} hitSlop={12} style={est.volver}>
              <Ionicons name="chevron-back" size={28} color={C.verdeOscuro} />
              <Texto negrita color={C.verdeOscuro}>Volver</Texto>
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            {titulo && <Titulo tam={volver ? T.titulo : 28}>{titulo}</Titulo>}
            {subtitulo && <Texto suave tam={T.chico}>{subtitulo}</Texto>}
          </View>
          {derecha}
        </View>
      )}
      {sinScroll ? cuerpo : (
        <KeyboardAwareScrollView
          bottomOffset={32}
          keyboardShouldPersistTaps="handled"
          refreshControl={alRecargar ? <RefreshControl refreshing={!!recargando} onRefresh={alRecargar} colors={[C.verde]} /> : undefined}
        >
          {cuerpo}
        </KeyboardAwareScrollView>
      )}
    </View>
  );
}

// ─── Formularios ──────────────────────────────────────────────────────────
export function Campo({ etiqueta, ayuda, style, ...props }: TextInputProps & { etiqueta: string; ayuda?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Texto negrita tam={16}>{etiqueta}{ayuda ? <Texto suave tam={14}>{"  "}{ayuda}</Texto> : null}</Texto>
      <TextInput
        placeholderTextColor="#9A958C"
        style={[est.input, props.multiline && { minHeight: 96, textAlignVertical: "top", paddingTop: 14 }, style]}
        {...props}
      />
    </View>
  );
}

export function Opciones<V extends string | number>({ opciones, valor, onCambio }: {
  opciones: { v: V; t: string }[]; valor: V | null | undefined; onCambio: (v: V) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {opciones.map((o) => {
        const sel = o.v === valor;
        return (
          <Pressable
            key={String(o.v)}
            accessibilityRole="button"
            accessibilityState={{ selected: sel }}
            onPress={() => onCambio(o.v)}
            style={[est.opcion, sel && { backgroundColor: C.verde, borderColor: C.verde }]}
          >
            <Text style={{ fontFamily: sel ? F.negrita : F.normal, fontSize: 17, color: sel ? C.blanco : C.texto }}>{o.t}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ─── Estados y mensajes ───────────────────────────────────────────────────
type Tono = "verde" | "naranja" | "rojo" | "gris";
const TONOS: Record<Tono, { fondo: string; texto: string }> = {
  verde: { fondo: C.panel, texto: C.verdeOscuro },
  naranja: { fondo: C.accionClaro, texto: C.accionOscuro },
  rojo: { fondo: C.alertaClaro, texto: C.alerta },
  gris: { fondo: C.neutro, texto: C.gris },
};

export function Chip({ texto, tono = "gris", icono, grande }: { texto: string; tono?: Tono; icono?: Icono; grande?: boolean }) {
  const t = TONOS[tono];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: t.fondo, borderRadius: R.chip, paddingHorizontal: grande ? 16 : 12, minHeight: grande ? 38 : 30 }}>
      {icono && <Ionicons name={icono} size={grande ? 18 : 15} color={t.texto} />}
      <Text style={{ fontFamily: F.negrita, fontSize: grande ? 17 : 14, color: t.texto }}>{texto}</Text>
    </View>
  );
}

export function Aviso({ children, tono = "verde", icono }: { children: ReactNode; tono?: Tono; icono?: Icono }) {
  const t = TONOS[tono];
  return (
    <View style={{ flexDirection: "row", gap: 12, backgroundColor: t.fondo, borderRadius: R.tarjeta, padding: 14, alignItems: "flex-start" }}>
      {icono && <Ionicons name={icono} size={24} color={t.texto} />}
      <View style={{ flex: 1, gap: 4 }}>
        {typeof children === "string" ? <Texto color={t.texto}>{children}</Texto> : children}
      </View>
    </View>
  );
}

export function Vacio({ titulo, texto, icono = "leaf-outline" }: { titulo: string; texto?: string; icono?: Icono }) {
  return (
    <View style={{ alignItems: "center", padding: 24, gap: 6, backgroundColor: C.blanco, borderRadius: R.tarjeta, borderWidth: 1, borderColor: C.linea }}>
      <Ionicons name={icono} size={32} color={C.borde} />
      <Texto negrita color={C.verde}>{titulo}</Texto>
      {texto && <Texto suave style={{ textAlign: "center" }}>{texto}</Texto>}
    </View>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 12, backgroundColor: C.fondo }}>
      <ActivityIndicator size="large" color={C.verde} />
      <Texto suave>{texto}</Texto>
    </View>
  );
}

/** Ventana grande de confirmación */
export function Dialogo({ visible, onCerrar, children }: { visible: boolean; onCerrar: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar} statusBarTranslucent>
      <View style={est.velo}>
        <KeyboardAwareScrollView bottomOffset={32} contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: ESPACIO, paddingTop: 48 }} keyboardShouldPersistTaps="handled">
          <View style={est.dialogo}>{children}</View>
        </KeyboardAwareScrollView>
      </View>
    </Modal>
  );
}

export function Separador() {
  return <View style={{ height: 1, backgroundColor: C.linea }} />;
}

const est = StyleSheet.create({
  encabezado: {
    flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: ESPACIO, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: C.borde, backgroundColor: C.fondo,
  },
  volver: { flexDirection: "row", alignItems: "center", marginLeft: -6, paddingRight: 6 },
  input: {
    fontFamily: F.normal, fontSize: T.base, color: C.texto, backgroundColor: C.blanco,
    borderWidth: 1.5, borderColor: C.linea, borderRadius: R.boton, paddingHorizontal: 16, minHeight: 56,
  },
  opcion: {
    minHeight: 50, paddingHorizontal: 18, borderRadius: R.boton, backgroundColor: C.blanco,
    borderWidth: 1.5, borderColor: C.linea, alignItems: "center", justifyContent: "center",
  },
  velo: { flex: 1, backgroundColor: "rgba(43,42,40,0.5)" },
  dialogo: { backgroundColor: C.fondo, borderRadius: 20, padding: 22, gap: 16 },
});
