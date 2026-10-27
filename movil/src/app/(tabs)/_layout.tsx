import { View } from "react-native";
import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "@/lib/tema";

type Nombre = React.ComponentProps<typeof Ionicons>["name"];

function icono(activo: Nombre, inactivo: Nombre) {
  return function Ico({ focused, color }: { focused: boolean; color: import("react-native").ColorValue }) {
    return <Ionicons name={focused ? activo : inactivo} size={27} color={color as string} />;
  };
}

export default function LayoutPestanas() {
  const ins = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.verdeOscuro,
        tabBarInactiveTintColor: C.gris,
        tabBarActiveBackgroundColor: C.panel,
        tabBarLabelStyle: { fontFamily: F.negrita, fontSize: 13, marginBottom: 4 },
        tabBarItemStyle: { borderRadius: 14, margin: 4 },
        tabBarStyle: { height: 76 + ins.bottom, paddingBottom: ins.bottom, paddingTop: 2, backgroundColor: C.blanco, borderTopColor: C.linea },
        sceneStyle: { backgroundColor: C.fondo },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Hoy", tabBarIcon: icono("home", "home-outline") }} />
      <Tabs.Screen name="pedidos" options={{ title: "Pedidos", tabBarIcon: icono("calendar", "calendar-outline") }} />
      <Tabs.Screen
        name="nuevo"
        options={{
          title: "Nuevo",
          tabBarActiveBackgroundColor: "transparent",
          tabBarIcon: () => (
            <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: C.accion, alignItems: "center", justifyContent: "center", marginTop: -6 }}>
              <Ionicons name="add" size={32} color={C.texto} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="compras" options={{ title: "Compras", tabBarIcon: icono("cart", "cart-outline") }} />
      <Tabs.Screen name="mas" options={{ title: "Más", tabBarIcon: icono("menu", "menu-outline") }} />
    </Tabs>
  );
}
