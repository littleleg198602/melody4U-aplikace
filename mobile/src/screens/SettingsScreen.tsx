import { useState, useCallback } from "react";
import { useRouter, useFocusEffect } from "expo-router";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Linking,
  Share,
  NativeModules,
  Alert,
} from "react-native";
import ScreenContainer from "@/components/ScreenContainer";
import PrimaryButton from "@/components/PrimaryButton";
import { colors as c } from "@/theme/colors";
import {
  readPersonal,
  toggleFavorite,
  deleteGreeting,
  SavedGreeting,
  readDraft,
  clearDraft,
  Draft,
} from "@/services/personal";
import type { LibraryTrack } from "@/types/api";
import { usePlayer } from "@/services/usePlayer";
import { localTrack, musicError } from "@/services/offline";

export default function SettingsScreen() {
  const router = useRouter();
  const audio = usePlayer();
  const [page, setPage] = useState("");
  const [history, setHistory] = useState<SavedGreeting[]>([]);
  const [favorites, setFavorites] = useState<LibraryTrack[]>([]);
  const [enabled, setEnabled] = useState<boolean>();
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft>();
  useFocusEffect(
    useCallback(() => {
      let mounted = true;
      readDraft().then((d) => {
        if (mounted) setDraft(d);
      });
      readPersonal().then((x) => {
        if (mounted) {
          setHistory(x.history);
          setFavorites(x.favorites);
        }
      });
      NativeModules.Occasions?.enabled()
        .then((v: boolean) => {
          if (mounted) setEnabled(v);
        })
        .catch(() => {});
      return () => {
        mounted = false;
      };
    }, []),
  );
  const row = (title: string, subtitle: string, press: () => void) => (
    <Pressable
      key={title}
      accessibilityRole="button"
      onPress={press}
      style={s.row}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.sub}>{subtitle}</Text>
      </View>
      <Text style={s.arrow}>›</Text>
    </Pressable>
  );
  const go = (p: string) => {
    void audio.stop();
    setPage(p);
    setError("");
  };
  return (
    <ScreenContainer>
      <Text style={s.heading}>{page || "Nastavení"}</Text>
      {!page && (
        <>
          {row("Můj profil", "Bez účtu · zdarma", () => go("Můj profil"))}
          {row("Moje přání", "Koncepty a vytvořené odkazy", () =>
            go("Moje přání"),
          )}
          {row("Připomínky", "Upozornění a kalendář", () =>
            router.push("/calendar"),
          )}
          {row("Hudba", "Oblíbené skladby", () => go("Oblíbené skladby"))}
          {row("Jazyk a oznámení", "Čeština", () => go("Jazyk a oznámení"))}
          {row("Tarify", "Zdarma, Standard a VIP", () =>
            router.push("/pricing"),
          )}
          {row("Soukromí", "Hlasové vzkazy a odkazy", () => go("Soukromí"))}
        </>
      )}
      {page === "Můj profil" && (
        <>
          <Text style={s.sub}>
            Používáš Melody4U zdarma bez účtu. Přihlášení a synchronizaci
            připravujeme.
          </Text>
          <PrimaryButton
            title="Moje přání"
            mode="ghost"
            onPress={() => go("Moje přání")}
          />
        </>
      )}
      {page === "Moje přání" && (
        <>
          {draft && (
            <>
              {row(
                draft.recipient
                  ? "Přání · " + draft.recipient
                  : "Rozpracované přání",
                "Pokračovat v úpravách",
                () =>
                  router.push({ pathname: "/create", params: { draft: "1" } }),
              )}
              <PrimaryButton
                mode="ghost"
                title="Smazat koncept"
                onPress={() =>
                  Alert.alert(
                    "Smazat koncept?",
                    "Uložená kopie hlasu se odstraní z telefonu.",
                    [
                      { text: "Zrušit" },
                      {
                        text: "Smazat",
                        style: "destructive",
                        onPress: () =>
                          clearDraft()
                            .then(() => setDraft(undefined))
                            .catch(() =>
                              setError("Koncept se nepodařilo smazat."),
                            ),
                      },
                    ],
                  )
                }
              />
            </>
          )}
          {!history.length && (
            <Text style={s.sub}>Zatím nemáš žádné vytvořené přání.</Text>
          )}
          {history.map((h) => {
            const modern = h.link.includes("/g/");
            const expired =
              Date.now() - h.created >= (modern ? 8 : 1) * 86400000;
            return (
              <View key={h.link} style={s.row}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={s.title}>{h.label}</Text>
                  <Text style={s.sub}>
                    {expired
                      ? "Platnost vypršela"
                      : modern
                        ? "24 h od prvního poslechu · spustit do 7 dnů"
                        : "Odkaz · 24 hodin od vytvoření"}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      Alert.alert("Odebrat odkaz z telefonu?", h.label, [
                        { text: "Zrušit" },
                        {
                          text: "Odebrat",
                          onPress: () => {
                            deleteGreeting(h.link)
                              .then((x) => setHistory(x.history))
                              .catch(() =>
                                setError("Nepodařilo se odebrat odkaz."),
                              );
                          },
                        },
                      ])
                    }
                  >
                    <Text style={{ color: c.accent }}>Odebrat</Text>
                  </Pressable>
                </View>
                {!expired && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() =>
                      Share.share({
                        message: [h.note, h.link].filter(Boolean).join("\n"),
                      }).catch(() => setError("Sdílení se nepodařilo."))
                    }
                  >
                    <Text style={s.arrow}>Sdílet ›</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          <PrimaryButton
            title="Nové přání"
            onPress={() => router.push("/create")}
          />
        </>
      )}
      {page === "Oblíbené skladby" && (
        <>
          {!favorites.length && (
            <Text style={s.sub}>
              Srdíčkem v hudební knihovně si ulož skladby, které se ti líbí.
            </Text>
          )}
          {favorites.map((t) => (
            <View key={t.key} style={s.row}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  localTrack(t)
                    .then((uri) => audio.toggle(t.key, uri))
                    .catch((e) =>
                      setError(musicError(e) || "Nelze přehrát skladbu."),
                    )
                }
              >
                <Text style={s.arrow}>
                  {audio.active === t.key ? "■" : "▶"}
                </Text>
              </Pressable>
              <Text style={[s.title, { flex: 1 }]}>{t.title || t.key}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Odebrat z oblíbených"
                onPress={() =>
                  toggleFavorite(t)
                    .then((x) => setFavorites(x.favorites))
                    .catch(() => setError("Nepodařilo se uložit změnu."))
                }
              >
                <Text style={{ color: c.accent, fontSize: 26 }}>♥</Text>
              </Pressable>
            </View>
          ))}
          <PrimaryButton
            title="Vybrat hudbu"
            onPress={() =>
              router.push({ pathname: "/create", params: { music: "1" } })
            }
          />
        </>
      )}
      {page === "Jazyk a oznámení" && (
        <>
          <Text style={s.title}>Jazyk aplikace: čeština</Text>
          {row(
            "Oznámení",
            enabled === undefined
              ? "Ověř v telefonu"
              : enabled
                ? "Zapnuto"
                : "Vypnuto",
            () => Linking.openSettings(),
          )}
          <PrimaryButton
            title="Moje připomínky"
            onPress={() => router.push("/calendar")}
          />
        </>
      )}
      {page === "Soukromí" && (
        <>
          <Text style={s.sub}>
            Každý, kdo má odkaz, si může přání pustit. Posílej ho jen lidem,
            kterým důvěřuješ. Připomínky, oblíbené skladby a historie odkazů
            zůstávají v telefonu.
          </Text>
          {row("Ochrana osobních údajů", "Melody4U", () =>
            Linking.openURL("https://melody4u.com/#/privacy"),
          )}
          {row("Podmínky", "Melody4U", () =>
            Linking.openURL("https://melody4u.com/#/terms"),
          )}
        </>
      )}
      {!!(error || audio.problem) && (
        <Text style={{ color: c.danger }}>{error || audio.problem}</Text>
      )}
      {!!page && (
        <PrimaryButton
          title="Zpět do nastavení"
          mode="ghost"
          onPress={() => go("")}
        />
      )}
    </ScreenContainer>
  );
}
const s = StyleSheet.create({
  heading: { color: c.text, fontSize: 30, fontWeight: "900" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: c.panel,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 16,
    padding: 16,
  },
  title: { color: c.text, fontSize: 17, fontWeight: "800" },
  sub: { color: c.textMuted, fontSize: 14, lineHeight: 20 },
  arrow: { color: c.accent, fontWeight: "700", fontSize: 19 },
});
