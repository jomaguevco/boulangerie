import { Text, View } from "react-native";
import { C } from "@/lib/tema";

/** El sello de la marca: la "b" itálica sobre verde pistacho (de la maqueta). */
export default function Logo({ tam = 44 }: { tam?: number }) {
  return (
    <View style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: C.panel, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: "serif", fontStyle: "italic", fontSize: tam * 0.62, color: C.verde, marginTop: -tam * 0.06 }}>b</Text>
    </View>
  );
}
