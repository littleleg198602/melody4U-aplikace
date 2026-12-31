import { useRouter, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { NativeModules, Pressable, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import ScreenContainer from "@/components/ScreenContainer";
import EventCard from "@/components/EventCard";
import { colors as c } from "@/theme/colors";
import {
  dateOf,
  fmt,
  names,
  title,
  eventDay,
  months,
  Reminder,
  Day,
} from "@/services/calendar";
import { usePlayer } from "@/services/usePlayer";

function upcoming(rows: Reminder[], now: Date) {
  const result: { r: Reminder; day: Day; date: Date }[] = [];
  for (const r of rows) {
    const day = eventDay(r, now);
    if (day) result.push({ r, day, date: new Date(day.y, day.m - 1, day.d) });
  }
  return result.sort((a, b) => a.date.getTime() - b.date.getTime());
}
export default function HomeScreen() {
  const router = useRouter();
  const audio = usePlayer();
  const [now, setNow] = useState(() => new Date());
  const [rows, setRows] = useState<Reminder[]>([]);
  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      const tick = () => {
        setNow(new Date());
        NativeModules.Occasions?.list()
          .then((raw: string) => {
            if (mounted) {
              const data = JSON.parse(raw);
              if (Array.isArray(data)) setRows(data);
            }
          })
          .catch(() => {});
      };
      tick();
      const t = setInterval(tick, 60000);
      return () => {
        mounted = false;
        clearInterval(t);
      };
    }, []),
  );
  const day = dateOf(now);
  const list = upcoming(rows, now);
  const todays = list.filter((x) => fmt(x.day) === fmt(day));
  const today = todays[0];
  const namedays = names(day);
  const [picked, pick] = useState("");
  const focus = namedays.includes(picked) ? picked : namedays[0];
  const create = (name?: string) =>
    router.push({
      pathname: "/create",
      params: name ? { recipient: name } : {},
    });
  const open = (v: Day, id?: string) =>
    router.push({
      pathname: "/calendar",
      params: { on: v.y + "-" + v.m + "-" + v.d, ...(id ? { id } : {}) },
    });
  return (
    <ScreenContainer tab="home">
      <StatusBar style="light" />
      <Text style={s.heading}>Koho dnes potěšíš?</Text>
      <EventCard
        tag="Dnes"
        title={today?.r.label || focus || title(day) || "Někdo blízký"}
        subtitle={
          today?.r.kind || (names(day).length ? "Svátek" : "Hudební přání")
        }
        birthday={today?.r.kind === "Narozeniny"}
        onCreate={() => create(today?.r.label || focus)}
        chooser={
          !today &&
          namedays.length > 1 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {namedays.map((name) => (
                <Pressable
                  accessibilityRole="button"
                  key={name}
                  accessibilityState={{ selected: focus === name }}
                  onPress={() => pick(name)}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: focus === name ? c.accent : c.panelAlt,
                  }}
                >
                  <Text
                    style={{
                      color: focus === name ? c.bg : c.text,
                      fontWeight: "700",
                    }}
                  >
                    {name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )
        }
      />
      {todays.length > 1 && (
        <View style={s.list}>
          {todays.slice(1).map(({ r }) => (
            <Pressable
              key={r.id}
              accessibilityRole="button"
              style={s.row}
              onPress={() => create(r.label)}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{r.label}</Text>
                <Text style={s.sub}>Dnes · {r.kind}</Text>
              </View>
              <Text style={{ color: c.accent, fontWeight: "700" }}>
                Vytvořit přání ›
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      <Text style={s.section}>Už brzy</Text>
      <View style={s.list}>
        {list
          .filter((x) => fmt(x.day) !== fmt(day))
          .slice(0, 4)
          .map(({ r, day: v }, i) => (
            <Pressable
              accessibilityRole="button"
              key={r.id}
              onPress={() => open(v, r.id)}
              style={[
                s.row,
                i > 0 && { borderTopWidth: 1, borderColor: c.border },
              ]}
            >
              <View style={s.badge}>
                <Text style={s.date}>{v.d}</Text>
                <Text style={s.month}>
                  {months[v.m - 1].slice(0, 3).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{r.label}</Text>
                <Text style={s.sub}>{r.kind}</Text>
              </View>
              <Text style={s.chevron}>›</Text>
            </Pressable>
          ))}
        {!list.some((x) => fmt(x.day) !== fmt(day)) && (
          <Text style={[s.sub, { padding: 16 }]}>
            Zatím nemáš žádné nadcházející připomínky.
          </Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({ pathname: "/calendar", params: { add: "1" } })
        }
      >
        <Text style={s.add}>+ Přidat připomínku</Text>
      </Pressable>
      <Text style={s.section}>Poslechni si ukázku</Text>
      {[
        ["Všechno nejlepší, mami!", "sample_mama_CZ"],
        ["Happy birthday, Mom!", "sample_mama_EN"],
      ].map(([label, file]) => (
        <Pressable
          key={file}
          accessibilityRole="button"
          onPress={() =>
            audio.toggle(file, "https://melody4u.com/assets/" + file + ".mp3")
          }
          style={s.sample}
        >
          <Text style={s.name}>
            {audio.active === file ? (audio.loading ? "…" : "■") : "▶"} {label}
          </Text>
        </Pressable>
      ))}
      {!!audio.problem && <Text style={s.sub}>{audio.problem}</Text>}
    </ScreenContainer>
  );
}
const s = StyleSheet.create({
  heading: {
    color: c.text,
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -0.6,
  },
  section: { color: c.text, fontSize: 23, fontWeight: "800" },
  list: {
    backgroundColor: c.panel,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 18,
    overflow: "hidden",
  },
  row: { flexDirection: "row", alignItems: "center", padding: 12, gap: 13 },
  badge: {
    backgroundColor: c.panelAlt,
    borderRadius: 12,
    minWidth: 48,
    padding: 6,
    alignItems: "center",
  },
  date: { color: c.text, fontSize: 24, fontWeight: "900" },
  month: { color: c.text, fontSize: 11, fontWeight: "800" },
  name: { color: c.text, fontWeight: "800", fontSize: 17 },
  sub: { color: c.textMuted, fontSize: 14 },
  chevron: { color: c.text, fontSize: 30 },
  add: {
    textAlign: "center",
    color: c.accent,
    fontWeight: "800",
    fontSize: 18,
    padding: 6,
  },
  sample: {
    backgroundColor: c.panel,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
});
