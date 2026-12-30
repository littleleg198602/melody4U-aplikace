import { ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { ScrollView, StyleSheet, View } from "react-native";
import { colors } from "@/theme/colors";
import { BrandHeader, BottomNav } from "@/components/AppChrome";
type Props = {
  children: ReactNode;
  tab?: "home" | "calendar";
  branded?: boolean;
};
export default function ScreenContainer({
  children,
  tab,
  branded = false,
}: Props) {
  return (
    <SafeAreaView
      edges={
        tab ? ["top", "left", "right", "bottom"] : ["left", "right", "bottom"]
      }
      style={styles.safe}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}
      >
        <View style={styles.card}>
          {(tab || branded) && <BrandHeader />}
          {children}
        </View>
      </ScrollView>
      {tab && <BottomNav active={tab} />}
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16 },
  card: {
    width: "100%",
    maxWidth: 580,
    alignSelf: "center",
    gap: 16,
    paddingBottom: 16,
  },
});
