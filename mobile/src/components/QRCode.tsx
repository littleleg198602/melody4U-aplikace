import { useMemo } from "react";
import { View, Text } from "react-native";
import qrcode from "qrcode-generator";

export default function QRCode({ value }: { value: string }) {
  const qr = useMemo(() => {
    const q = qrcode(0, "M");
    q.addData(value);
    q.make();
    return q;
  }, [value]);
  const count = qr.getModuleCount();
  const size = Math.max(2, Math.floor(230 / (count + 8)));
  return (
    <View
      style={{ alignSelf: "center", alignItems: "center", gap: 6 }}
      accessibilityLabel="QR kód odkazu na přání"
    >
      <View style={{ backgroundColor: "#fff", padding: 4 * size }}>
        {Array.from({ length: count }, (_, r) => (
          <View key={r} style={{ flexDirection: "row" }}>
            {Array.from({ length: count }, (_, c) => (
              <View
                key={c}
                style={{
                  width: size,
                  height: size,
                  backgroundColor: qr.isDark(r, c) ? "#000" : "#fff",
                }}
              />
            ))}
          </View>
        ))}
      </View>
      <Text style={{ color: "#fff" }}>Naskenuj fotoaparátem telefonu</Text>
    </View>
  );
}
