import { useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colors as c } from "@/theme/colors";

export function BrandHeader() {
  const router = useRouter();
  return (
    <View style={s.header}>
      <Image
        source={require("../../assets/brand.jpg")}
        resizeMode="contain"
        style={{ width: 176, height: 40 }}
        accessibilityLabel="Melody4U"
      />
      <Pressable
        onPress={() => router.push("/settings")}
        accessibilityRole="button"
        accessibilityLabel="Nastavení"
        hitSlop={8}
      >
        <Text style={{ color: c.text, fontSize: 30 }}>⚙</Text>
      </Pressable>
    </View>
  );
}
export function BottomNav({
  active,
}: {
  active: "home" | "create" | "calendar";
}) {
  const router = useRouter();
  const links = [
    { id: "home", label: "Domů", icon: "⌂", href: "/" },
    { id: "create", label: "Vytvořit", icon: "⊕", href: "/create" },
    { id: "calendar", label: "Kalendář", icon: "▦", href: "/calendar" },
  ] as const;
  return (
    <View style={s.nav}>
      {links.map((t) => (
        <Pressable
          key={t.id}
          accessibilityRole="tab"
          accessibilityState={{ selected: active === t.id }}
          onPress={() => {
            if (active !== t.id) {
              if (t.id === "create") router.push(t.href);
              else router.replace(t.href);
            }
          }}
          style={s.item}
        >
          <Text
            style={[s.icon, { color: active === t.id ? c.accent : c.text }]}
          >
            {t.icon}
          </Text>
          <Text
            style={{
              color: active === t.id ? c.accent : c.text,
              fontWeight: "700",
              fontSize: 12,
            }}
          >
            {t.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  nav: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderColor: c.border,
    backgroundColor: c.bg,
    paddingVertical: 8,
  },
  item: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    minHeight: 52,
    justifyContent: "center",
  },
  icon: { fontSize: 30, lineHeight: 34, fontWeight: "600" },
});
