import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import PrimaryButton from "@/components/PrimaryButton";
import { colors as c } from "@/theme/colors";
export default function EventCard({
  tag,
  title,
  subtitle,
  birthday = false,
  onCreate,
  children,
  chooser,
}: {
  tag: string;
  title: string;
  subtitle: string;
  birthday?: boolean;
  onCreate: () => void;
  children?: React.ReactNode;
  chooser?: React.ReactNode;
}) {
  return (
    <LinearGradient colors={["#38104e", "#2a0d40", "#491044"]} style={s.panel}>
      <View style={s.art}>
        <Image
          source={
            birthday
              ? require("../../assets/cake.jpg")
              : require("../../assets/gift.jpg")
          }
          style={s.image}
          resizeMode="cover"
        />
        <LinearGradient
          colors={["#351046", "#35104600"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={s.fade}
        />
        <View style={s.words}>
          <Text style={s.tag}>{tag}</Text>
          <Text style={s.name}>{title}</Text>
          <Text style={s.subtitle}>{subtitle}</Text>
        </View>
      </View>
      {chooser}
      <PrimaryButton title="Vytvořit přání" onPress={onCreate} />
      {children}
    </LinearGradient>
  );
}
const s = StyleSheet.create({
  panel: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: c.border,
    padding: 12,
    gap: 12,
    overflow: "hidden",
  },
  art: {
    minHeight: 142,
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 12,
  },
  image: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: "56%",
    height: "100%",
  },
  fade: { position: "absolute", left: "39%", width: "20%", height: "100%" },
  words: { width: "60%", padding: 7, gap: 4 },
  tag: {
    fontSize: 12,
    fontWeight: "800",
    color: c.success,
    textTransform: "uppercase",
  },
  name: { fontSize: 28, fontWeight: "900", color: c.text },
  subtitle: { fontSize: 16, color: c.textMuted },
});
