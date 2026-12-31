import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams } from "expo-router";
import {
  readPersonal,
  toggleFavorite,
  rememberGreeting,
  readDraft,
  saveDraft,
  clearDraft,
} from "@/services/personal";
import { Audio } from "expo-av";
import * as Clipboard from "expo-clipboard";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  AppState,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import QRCode from "@/components/QRCode";
import PrimaryButton from "@/components/PrimaryButton";
import ScreenContainer from "@/components/ScreenContainer";
import {
  fetchLibraryWithCache,
  getCachedLibrary,
  submitRenderRequest,
} from "@/services/api";
import { toAbsoluteApiUrl } from "@/services/config";
import { usePlayer } from "@/services/usePlayer";
import { colors } from "@/theme/colors";
import type { CreateFlowStep, RenderRequestPayload } from "@/types/create";
import type { LibraryTrack } from "@/types/api";

const steps = { voice: "Hlas", music: "Hudba", finish: "Náhled" };
type Voice = Omit<RenderRequestPayload, "selectedTrack">;
const seconds = (ms: number) => Math.floor(ms / 1000);
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export default function CreateScreen() {
  const params = useLocalSearchParams<{
    recipient?: string;
    music?: string;
    draft?: string;
  }>();
  const [recipient, setRecipient] = useState(
    typeof params.recipient === "string" ? params.recipient : "",
  );
  const [qr, setQR] = useState(false);
  const [step, setStep] = useState<CreateFlowStep>(
    params.music === "1" ? "music" : "voice",
  );
  const [favorites, setFavorites] = useState<LibraryTrack[]>([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [note, setNote] = useState("");
  const [voice, setVoice] = useState<Voice>();
  const [recording, setRecording] = useState(false);
  const rec = useRef<Audio.Recording | null>(null);
  const mounted = useRef(false);
  const guard = useRef(false);
  const [time, setTime] = useState(0);
  const [tracks, setTracks] = useState<LibraryTrack[]>([]);
  const [query, setQuery] = useState("");
  const [count, setCount] = useState(8);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<LibraryTrack>();
  const [busy, setBusy] = useState("");
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const audio = usePlayer();

  useEffect(() => {
    mounted.current = true;
    if (params.draft === "1")
      void readDraft().then((d) => {
        if (d && mounted.current) {
          setVoice(d.voice);
          setNote(d.note);
          setRecipient(d.recipient);
          setSelected(d.track);
          setStep(d.track ? "finish" : "voice");
        } else if (mounted.current) setError("Koncept již není dostupný.");
      });
    void loadLibrary();
    void readPersonal().then((x) => {
      if (mounted.current) setFavorites(x.favorites);
    });
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" && rec.current && !guard.current)
        void stopRecording();
    });
    return () => {
      mounted.current = false;
      sub.remove();
      const item = rec.current;
      rec.current = null;
      if (item)
        void item
          .stopAndUnloadAsync()
          .catch(() => {})
          .finally(resetAudio);
    };
  }, []);

  async function loadLibrary() {
    setLoading(true);
    try {
      const cached = await getCachedLibrary();
      if (cached.length && mounted.current) setTracks(cached);
      const { fresh } = await fetchLibraryWithCache();
      if (mounted.current) {
        setTracks(fresh);
        setSelected((old) => fresh.find((t) => t.key === old?.key) || old);
      }
    } catch {
      /* An empty list shows a retry button in the music step. */
    } finally {
      if (mounted.current) setLoading(false);
    }
  }
  const filtered = useMemo(
    () =>
      tracks.filter(
        (t) =>
          (!onlyFavorites || favorites.some((f) => f.key === t.key)) &&
          fold((t.title || "") + " " + t.key).includes(fold(query.trim())),
      ),
    [tracks, query, onlyFavorites, favorites],
  );

  function go(next: CreateFlowStep) {
    void audio.stop();
    setError("");
    setMessage("");
    setStep(next);
  }
  async function run(label: string, fn: () => Promise<void>, failure: string) {
    if (guard.current) return;
    guard.current = true;
    setBusy(label);
    setMessage("");
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(
        err instanceof Error && err.message === "music_too_short"
          ? "Hudba je kratší než vzkaz. Vrať se na hudbu a vyber delší skladbu, aby nechyběl konec přání."
          : failure,
      );
    } finally {
      guard.current = false;
      setBusy("");
    }
  }
  async function resetAudio() {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    }).catch(() => {});
  }
  function startRecording() {
    return run(
      "Připravuji mikrofon…",
      async () => {
        await audio.stop();
        const permission = await Audio.requestPermissionsAsync();
        if (!mounted.current) return;
        if (!permission.granted) {
          setError(
            "Povol mikrofon v nastavení telefonu nebo vyber zvukový soubor.",
          );
          return;
        }
        const item = new Audio.Recording();
        try {
          await Audio.setAudioModeAsync({
            allowsRecordingIOS: true,
            playsInSilentModeIOS: true,
          });
          await item.prepareToRecordAsync(
            Audio.RecordingOptionsPresets.HIGH_QUALITY,
          );
          setTime(0);
          item.setOnRecordingStatusUpdate((status) =>
            setTime(seconds(status.durationMillis)),
          );
          await item.startAsync();
          if (!mounted.current || AppState.currentState === "background") {
            await item.stopAndUnloadAsync();
            await resetAudio();
            return;
          }
          rec.current = item;
          setRecording(true);
        } catch (e) {
          await item.stopAndUnloadAsync().catch(() => {});
          await resetAudio();
          throw e;
        }
      },
      "Mikrofon se nepodařilo spustit. Zkus zavřít jiné aplikace, které ho používají.",
    );
  }
  function stopRecording() {
    return run(
      "Ukládám hlas…",
      async () => {
        const item = rec.current;
        if (!item) return;
        rec.current = null;
        try {
          const status = await item.stopAndUnloadAsync();
          const uri = item.getURI();
          if (!uri || status.durationMillis < 300) throw new Error();
          setVoice({
            voiceUri: uri,
            voiceMime: "audio/mp4",
            voiceName: "Nahrávka.m4a",
          });
        } finally {
          setRecording(false);
          await resetAudio();
        }
      },
      "Nahrávku se nepodařilo uložit. Zkus prosím delší vzkaz.",
    );
  }
  function pick() {
    return run(
      "Vybírám soubor…",
      async () => {
        await audio.stop();
        const result = await DocumentPicker.getDocumentAsync({
          type: "audio/*",
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (result.canceled) return;
        const a = result.assets[0];
        if (a.size === 0) throw new Error();
        setVoice({
          voiceUri: a.uri,
          voiceMime: a.mimeType || "audio/mpeg",
          voiceName: a.name,
        });
      },
      "Soubor se nepodařilo otevřít. Vyber jinou nahrávku.",
    );
  }
  function submit() {
    if (!selected || !voice || recording || link) return;
    return run(
      "Připravuji přání…",
      async () => {
        await audio.stop();
        const result = await submitRenderRequest(
          { ...voice, selectedTrack: selected },
          setBusy,
        );
        setLink(result.shareLink);
        go("result");
        if (voice.voiceUri.includes("/m4u-draft-"))
          void clearDraft().catch(() => {});
        void rememberGreeting({
          link: result.shareLink,
          label: recipient
            ? "Přání · " + recipient
            : selected.title || selected.key,
          note: note.trim(),
          created: Date.now(),
        }).catch(() =>
          setMessage(
            "Přání je hotové, ale jeho odkaz se nepodařilo uložit do historie.",
          ),
        );
      },
      "Přání se nepodařilo dokončit. Zkontroluj připojení a zkus to znovu. Tvůj výběr zůstal uložený na této obrazovce.",
    );
  }
  const shareText = [note.trim(), link].filter(Boolean).join("\n");
  const disabled = !!busy;
  return (
    <ScreenContainer key={step}>
      {!!recipient && (
        <View style={{ gap: 4 }}>
          <Text style={styles.reviewLabel}>Příjemce přání</Text>
          <Text style={styles.title}>{recipient}</Text>
        </View>
      )}
      {step !== "result" && (
        <View style={styles.stepper}>
          {Object.entries(steps).map(([id, label], i) => (
            <View
              key={id}
              style={[styles.stepPill, id === step && styles.stepPillActive]}
            >
              <Text
                style={[
                  styles.stepPillText,
                  id === step && styles.stepPillTextActive,
                ]}
              >
                {i + 1} {label}
              </Text>
            </View>
          ))}
        </View>
      )}
      {!!(error || audio.problem) && (
        <Text accessibilityLiveRegion="polite" style={styles.alert}>
          {error || audio.problem}
        </Text>
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={styles.link}>
          {message}
        </Text>
      )}
      {!!busy && (
        <View style={styles.line}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.helper}>{busy}</Text>
        </View>
      )}
      {step === "voice" && (
        <>
          <Text style={styles.title}>
            {selected && !voice ? "Hudba je připravená" : "Nahraj vzkaz"}
          </Text>
          {selected && !recording && (
            <View style={styles.panel}>
              <Text style={styles.reviewLabel}>Vybraná skladba</Text>
              <Text style={styles.reviewValue}>
                {selected.title || selected.key}
              </Text>
              <PrimaryButton
                title="Změnit skladbu"
                mode="ghost"
                disabled={disabled}
                onPress={() => go("music")}
              />
            </View>
          )}
          <Image
            source={require("../../assets/wave.jpg")}
            resizeMode="cover"
            style={{ width: "100%", height: 114, borderRadius: 16 }}
          />
          <Text style={styles.helper}>
            Oslov toho, komu přání posíláš. Připomeň mu třeba chvíli, kdy jste
            se spolu naposledy smáli.
          </Text>
          <View style={styles.panel}>
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={recording ? stopRecording : startRecording}
              style={styles.mic}
            >
              <Text style={styles.micSymbol}>{recording ? "■" : "♩"}</Text>
              <Text style={styles.section}>
                {recording
                  ? "Zastavit  ·  " + time + " s"
                  : voice
                    ? "Nahrát znovu"
                    : "Nahrát hlas"}
              </Text>
            </Pressable>
            {!recording && (
              <PrimaryButton
                title="Vybrat zvukový soubor"
                mode="ghost"
                disabled={disabled}
                onPress={pick}
              />
            )}
          </View>
          {voice && !recording && (
            <>
              <Text numberOfLines={2} style={styles.helper}>
                {voice.voiceName}
              </Text>
              <PrimaryButton
                title={audio.active ? "Zastavit poslech" : "Poslechnout hlas"}
                mode="ghost"
                disabled={disabled}
                onPress={() => audio.toggle("voice", voice.voiceUri)}
              />
            </>
          )}
          <PrimaryButton
            title={selected ? "Přejít na náhled  →" : "Vybrat hudbu  →"}
            disabled={disabled || recording || !voice}
            onPress={() => go(selected ? "finish" : "music")}
          />
          {!selected && !voice && !recording && (
            <PrimaryButton
              title="Nejdřív vybrat hudbu"
              mode="ghost"
              disabled={disabled}
              onPress={() => go("music")}
            />
          )}
        </>
      )}
      {step === "music" && (
        <>
          <Text style={styles.title}>Hudební knihovna</Text>
          <TextInput
            value={query}
            onChangeText={(q) => {
              setQuery(q);
              setCount(8);
            }}
            placeholder="Hledat název nebo kategorii"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
          />
          <PrimaryButton
            title={onlyFavorites ? "Všechny skladby" : "♡ Oblíbené skladby"}
            mode="ghost"
            onPress={() => {
              setOnlyFavorites(!onlyFavorites);
              setCount(8);
            }}
          />
          {!!selected && (
            <Text style={styles.link}>
              Vybráno · {selected.title || selected.key}
            </Text>
          )}
          <PrimaryButton
            title={voice ? "Zkontrolovat přání  →" : "Pokračovat k nahrávání"}
            disabled={!selected}
            onPress={() => go(voice ? "finish" : "voice")}
          />
          {loading && !tracks.length && (
            <Text style={styles.helper}>
              Načítám hudbu… První připojení může chvíli trvat.
            </Text>
          )}
          {!loading && !tracks.length && (
            <PrimaryButton
              title="Načíst knihovnu znovu"
              onPress={loadLibrary}
              mode="ghost"
            />
          )}
          {!!tracks.length && !filtered.length && (
            <Text style={styles.helper}>
              Nic jsme nenašli. Zkus jiná slova.
            </Text>
          )}
          {filtered.slice(0, count).map((t) => {
            const chosen = selected?.key === t.key;
            const playing = audio.active === t.key;
            const title = t.title || t.key;
            return (
              <View
                key={t.key}
                style={[
                  styles.track,
                  styles.line,
                  chosen && styles.trackActive,
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    (playing ? "Zastavit " : "Poslechnout ") + title
                  }
                  style={styles.listen}
                  onPress={() =>
                    audio.toggle(
                      t.key,
                      toAbsoluteApiUrl(
                        t.previewUrl ||
                          "/api/media/" + encodeURIComponent(t.key),
                      ),
                    )
                  }
                >
                  {playing && audio.loading ? (
                    <ActivityIndicator color={colors.accent} />
                  ) : (
                    <Text style={styles.section}>{playing ? "■" : "▶︎"}</Text>
                  )}
                </Pressable>
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: chosen }}
                  style={{ flex: 1, paddingVertical: 6 }}
                  onPress={() => {
                    if (!playing) void audio.stop();
                    setSelected(t);
                  }}
                >
                  <Text style={styles.trackTitle}>{title}</Text>
                  <Text style={styles.trackMeta}>
                    {chosen ? "✓ Vybráno" : "Vybrat skladbu"}
                    {t.durationSec
                      ? " · " +
                        Math.floor(t.durationSec / 60) +
                        ":" +
                        String(Math.floor(t.durationSec % 60)).padStart(2, "0")
                      : ""}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    favorites.some((f) => f.key === t.key)
                      ? "Odebrat z oblíbených"
                      : "Přidat do oblíbených"
                  }
                  onPress={() =>
                    toggleFavorite(t)
                      .then((x) => setFavorites(x.favorites))
                      .catch(() => setError("Oblíbené se nepodařilo uložit."))
                  }
                  hitSlop={6}
                >
                  <Text style={{ color: colors.accent, fontSize: 25 }}>
                    {favorites.some((f) => f.key === t.key) ? "♥" : "♡"}
                  </Text>
                </Pressable>
              </View>
            );
          })}
          {count < filtered.length && (
            <PrimaryButton
              title="Další skladby"
              mode="ghost"
              onPress={() => setCount(count + 10)}
            />
          )}
          {!!selected && (
            <PrimaryButton
              title={voice ? "Zkontrolovat přání  →" : "Pokračovat k nahrávání"}
              onPress={() => go(voice ? "finish" : "voice")}
            />
          )}
          <PrimaryButton
            title="Zpět na hlas"
            mode="ghost"
            onPress={() => go("voice")}
          />
        </>
      )}
      {step === "finish" && (
        <>
          <Text style={styles.title}>Náhled přání</Text>
          <Image
            source={require("../../assets/wave.jpg")}
            resizeMode="cover"
            style={{ width: "100%", height: 100, borderRadius: 16 }}
          />
          <View style={styles.panel}>
            <Text style={styles.reviewLabel}>Hlas</Text>
            <Text style={styles.reviewValue}>{voice?.voiceName}</Text>
            {voice && (
              <PrimaryButton
                mode="ghost"
                title={
                  audio.active === "voice" ? "Zastavit hlas" : "Přehrát vzkaz"
                }
                disabled={disabled}
                onPress={() => audio.toggle("voice", voice.voiceUri)}
              />
            )}
            <Text style={styles.reviewLabel}>Hudba</Text>
            <Text style={styles.reviewValue}>
              {selected?.title || selected?.key}
            </Text>
            {selected && (
              <PrimaryButton
                mode="ghost"
                title={
                  audio.active === "preview"
                    ? "Zastavit ukázku"
                    : "Přehrát ukázku skladby"
                }
                disabled={disabled}
                onPress={() =>
                  audio.toggle(
                    "preview",
                    toAbsoluteApiUrl(
                      selected.previewUrl ||
                        "/api/media/" + encodeURIComponent(selected.key),
                    ),
                  )
                }
              />
            )}
            <Text style={styles.helper}>
              Hlas a hudbu spojíme po potvrzení přání.
            </Text>
          </View>
          <Text style={styles.helper}>
            Věnování přidáme ke zprávě s odkazem. Ve zvuku zůstane jen tvůj hlas
            a hudba.
          </Text>
          <TextInput
            style={[styles.input, styles.greetingInput]}
            placeholder="Věnování (volitelné)"
            editable={!disabled}
            multiline
            maxLength={500}
            value={note}
            onChangeText={setNote}
            placeholderTextColor={colors.textMuted}
          />
          <Text style={styles.helper}>
            Po potvrzení odešleme hlas na server Melody4U. Přání půjde
            poslouchat 24 hodin od vytvoření odkazu.
          </Text>
          <PrimaryButton
            title={busy || "Vytvořit přání za 0 Kč"}
            onPress={submit}
            disabled={disabled || !voice || !selected}
          />
          <PrimaryButton
            title="Zpět na hudbu"
            mode="ghost"
            disabled={disabled}
            onPress={() => go("music")}
          />
        </>
      )}
      {step !== "result" && !!voice && !recording && (
        <PrimaryButton
          title="Uložit rozpracované přání"
          mode="ghost"
          disabled={disabled}
          onPress={() =>
            run(
              "Ukládám koncept…",
              async () => {
                const stored = await saveDraft({
                  recipient,
                  note,
                  voice,
                  track: selected,
                });
                setVoice(stored);
                setMessage("Koncept uložen v telefonu.");
              },
              "Koncept se nepodařilo uložit.",
            )
          }
        />
      )}
      {step === "result" && (
        <>
          <Text style={styles.title}>Přání je hotové!</Text>
          <Text style={styles.helper}>
            Pošli ho někomu blízkému. Odkaz platí 24 hodin od vytvoření.
          </Text>
          <View style={styles.panel}>
            <Text selectable style={styles.reviewValue}>
              {shareText}
            </Text>
          </View>
          <PrimaryButton
            title="Sdílet přání"
            disabled={disabled}
            onPress={() =>
              run(
                "Otevírám sdílení…",
                async () => {
                  await Share.share({ message: shareText });
                },
                "Zkopíruj odkaz a vlož ho do zprávy.",
              )
            }
          />
          <PrimaryButton
            title="Kopírovat odkaz"
            mode="ghost"
            disabled={disabled}
            onPress={() =>
              run(
                "Kopíruji…",
                async () => {
                  if (!(await Clipboard.setStringAsync(link)))
                    throw new Error();
                  setMessage("Odkaz zkopírován.");
                },
                "Označ odkaz dlouhým stiskem a zkopíruj ho.",
              )
            }
          />
          <PrimaryButton
            title={qr ? "Skrýt QR kód" : "Ukázat QR kód"}
            mode="ghost"
            onPress={() => setQR(!qr)}
          />
          {qr && <QRCode value={link} />}
          <PrimaryButton
            title="Pohled příjemce"
            mode="ghost"
            disabled={disabled}
            onPress={() =>
              Linking.openURL(link).catch(() =>
                setError("Odkaz se nepodařilo otevřít."),
              )
            }
          />
          <PrimaryButton
            title="Další přání"
            mode="ghost"
            disabled={disabled}
            onPress={() => {
              setRecipient("");
              setOnlyFavorites(false);
              setTime(0);
              setQR(false);
              setVoice(undefined);
              setSelected(undefined);
              setNote("");
              setLink("");
              setQuery("");
              setCount(8);
              go("voice");
            }}
          />
        </>
      )}
    </ScreenContainer>
  );
}
const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 28, fontWeight: "800" },

  stepper: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  stepPill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: colors.panel,
  },
  stepPillActive: {
    borderColor: colors.accent,
    backgroundColor: colors.panelAlt,
  },
  stepPillText: { color: colors.textMuted, fontSize: 12, fontWeight: "700" },
  stepPillTextActive: { color: colors.accent },
  panel: {
    backgroundColor: colors.panel,
    borderRadius: 14,
    borderColor: colors.border,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  section: { color: colors.text, fontSize: 18, fontWeight: "700" },
  helper: { color: colors.textMuted, lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 10,
    color: colors.text,
    backgroundColor: colors.panelAlt,
  },
  greetingInput: {
    minHeight: 96,
    textAlignVertical: "top",
  },

  track: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 10,
    marginBottom: 0,
    backgroundColor: colors.panelAlt,
  },
  trackActive: { borderColor: colors.accent },
  trackTitle: { color: colors.text, fontWeight: "700" },
  trackMeta: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  reviewLabel: {
    color: colors.textMuted,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  reviewValue: {
    color: colors.text,
    fontSize: 15,
  },
  link: { color: colors.success, fontWeight: "700" },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  mic: { alignItems: "center", paddingVertical: 16, gap: 12 },
  micSymbol: {
    fontSize: 34,
    textAlign: "center",
    lineHeight: 80,
    backgroundColor: colors.accent,
    color: colors.bg,
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: "hidden",
  },
  listen: {
    alignItems: "center",
    justifyContent: "center",
    height: 46,
    width: 46,
    borderRadius: 23,
    backgroundColor: colors.border,
  },
  alert: { color: "#ffb4c7", lineHeight: 21 },
});
