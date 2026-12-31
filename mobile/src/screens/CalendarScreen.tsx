import { useEffect, useState, useRef } from "react";
import {
  Alert,
  AppState,
  Keyboard,
  Linking,
  Modal,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import EventCard from "@/components/EventCard";
import ScreenContainer from "@/components/ScreenContainer";
import PrimaryButton from "@/components/PrimaryButton";
import { colors as c } from "@/theme/colors";
import {
  initialTime,
  alarm,
  type Day,
  type Reminder,
  months,
  holiday,
  names,
  title,
  dateOf,
  fmt,
  valid,
  search,
  next,
  eventDay,
  pendingAlert,
  occurs,
  caption,
} from "@/services/calendar";

const local:
  | undefined
  | {
      list(): Promise<string>;
      enabled(): Promise<boolean>;
      write(data: string): Promise<boolean>;
      pickTime(h: number, m: number): Promise<string | null>;
    } = NativeModules.Occasions;
const makeId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);
const leads = [0, 1, 3, 7];
const leadLabels = ["V den akce", "Den předem", "3 dny předem", "Týden předem"];
function Chip({
  label,
  active = false,
  press,
}: {
  label: string;
  active?: boolean;
  press: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={press}
      style={[s.chip, active && s.active]}
    >
      <Text style={[s.link, active && s.dark]}>{label}</Text>
    </Pressable>
  );
}
function Settings() {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => void Linking.openSettings()}
      style={s.notice}
    >
      <Text style={s.link}>
        Oznámení jsou vypnutá. Otevřít nastavení telefonu ›
      </Text>
    </Pressable>
  );
}
function Editor({
  initial,
  existing,
  close,
  update,
  enabled,
}: {
  initial: Reminder;
  existing: boolean;
  close: () => void;
  update: (r: Reminder, remove: boolean) => Promise<void>;
  enabled: boolean;
}) {
  const [r, set] = useState(initial);
  const [dateText, setDateText] = useState(fmt(initial));
  const [dateError, setDateError] = useState(false);
  const [busy, working] = useState(false);
  const [blocked, block] = useState(false);
  const [error, warn] = useState("");
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  const day = eventDay(r, clock);
  const occurrence = pendingAlert(r, clock);
  const suggest = day && {
    ...r,
    ...day,
    lead: 0,
    time: initialTime(day, clock),
  };
  const [finding, setFinding] = useState(false);
  const matches =
    finding && r.kind === "Svátek" ? search(r.label, dateOf(clock)) : [];
  function chooseName(value: Day & { name: string }) {
    Keyboard.dismiss();
    setFinding(false);
    setDateText(fmt(value));
    setDateError(false);
    change({
      label: value.name,
      y: value.y,
      m: value.m,
      d: value.d,
      time: initialTime(value, clock),
    });
  }
  const movable =
    r.kind === "Vlastní" &&
    /^Vel(ikonoční|ký pátek)/.test(initial.label) &&
    initial.label === holiday(r.y, r.m, r.d);
  const change = (x: Partial<Reminder>) => {
    set({ ...r, ...x });
    warn("");
  };
  async function save(remove = false) {
    if (!local || busy) return;
    working(true);
    try {
      const now = new Date();
      const when = pendingAlert(r, now);
      setClock(now);
      if (!remove) {
        if (dateError || !when || !r.label.trim()) {
          warn("Doplň název a zvol budoucí čas.");
          return;
        }
        if (!(await local.enabled())) {
          if (Platform.OS === "android" && Number(Platform.Version) >= 33)
            await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            );
          if (!(await local.enabled())) {
            block(true);
            warn(
              "Připomínka se zatím neuložila. Povol oznámení a zkus to znovu.",
            );
            return;
          }
        }
      }
      await update({ ...r, label: r.label.trim(), y: when?.y ?? r.y }, remove);
    } catch (e) {
      warn(
        e instanceof Error && e.message === "duplicate"
          ? "Tuhle připomínku už máš uloženou."
          : "Uložení se nezdařilo. Zkus to znovu.",
      );
    } finally {
      working(false);
    }
  }
  async function pick() {
    if (!local) return;
    const [h, m] = r.time.split(":").map(Number);
    try {
      const t = await local.pickTime(h, m);
      if (t) change({ time: t });
    } catch {
      warn("Čas se nepodařilo nastavit.");
    }
  }
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => {
        if (!busy) close();
      }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={s.editor}
      >
        <View style={s.row}>
          <Text style={s.eye}>{fmt(r)}</Text>
          <Chip
            label="Zrušit"
            press={() => {
              if (!busy) close();
            }}
          />
        </View>
        <Text style={s.head}>
          {existing
            ? "Upravit připomínku"
            : r.kind === "Vlastní"
              ? "Vlastní událost"
              : r.kind}
        </Text>
        <View style={s.wrap}>
          {["Svátek", "Narozeniny", "Výročí", "Vlastní"].map((kind) => (
            <Chip
              key={kind}
              label={kind}
              active={kind === r.kind}
              press={() => {
                setFinding(kind === "Svátek");
                change({ kind, annual: kind !== "Vlastní" });
              }}
            />
          ))}
        </View>
        <TextInput
          accessibilityLabel="Jméno nebo název"
          style={s.input}
          placeholderTextColor={c.textMuted}
          placeholder={
            r.kind === "Vlastní"
              ? "Co si chceš připomenout?"
              : r.kind === "Svátek"
                ? "Hledat jméno"
                : "Jméno nebo název"
          }
          value={r.label}
          onChangeText={(label) => {
            setFinding(true);
            change({ label });
          }}
          maxLength={70}
        />
        {matches.length > 0 && (
          <View style={{ gap: 6 }}>
            <Text style={s.muted}>Vyber jméno pro doplnění data svátku</Text>
            {matches.map((x) => (
              <Pressable
                key={x.name + fmt(x)}
                style={s.entry}
                accessibilityRole="button"
                onPress={() => chooseName(x)}
              >
                <Text style={s.bold}>{x.name}</Text>
                <Text style={s.link}>{fmt(x)} ›</Text>
              </Pressable>
            ))}
          </View>
        )}
        <Text style={s.bold}>Datum (den. měsíc. rok)</Text>
        <TextInput
          accessibilityLabel="Datum"
          style={s.input}
          value={dateText}
          onChangeText={(value) => {
            setFinding(false);
            setDateText(value);
            const match = /^\s*(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})\s*$/.exec(
              value,
            );
            const day = match
              ? {
                  d: Number(match[1]),
                  m: Number(match[2]),
                  y: Number(match[3]),
                }
              : undefined;
            setDateError(!day || !valid(day));
            if (day && valid(day)) change(day);
          }}
        />
        {dateError && (
          <Text style={s.bad}>Zadej platné datum, např. 12. 1. 2027.</Text>
        )}
        <Text style={s.bold}>Kdy tě upozornit?</Text>
        <View style={s.wrap}>
          {leads.map((lead, i) => (
            <Chip
              key={lead}
              label={leadLabels[i]}
              active={lead === r.lead}
              press={() => change({ lead })}
            />
          ))}
        </View>
        <View style={s.row}>
          <Text style={s.bold}>Čas upozornění</Text>
          <Chip label={r.time + "  ›"} press={pick} />
        </View>
        <View style={s.wrap}>
          {(movable ? [false] : [true, false]).map((annual) => (
            <Chip
              key={String(annual)}
              label={annual ? "Každý rok" : "Jen jednou"}
              active={annual === r.annual}
              press={() => change({ annual })}
            />
          ))}
        </View>
        {movable && (
          <Text style={s.muted}>
            Velikonoce mají každý rok jiné datum. Toto upozornění platí jen pro
            zvolený termín.
          </Text>
        )}
        {r.d === 29 && r.m === 2 && r.annual && (
          <Text style={s.muted}>Jen v přestupných letech.</Text>
        )}
        <View style={s.notice}>
          <Text style={s.muted}>
            {occurrence
              ? "Nejbližší upozornění " +
                fmt(dateOf(occurrence.date)) +
                " kolem " +
                occurrence.date.toTimeString().slice(0, 5)
              : day
                ? "Čas upozornění pro " +
                  fmt(day) +
                  " už uplynul. Zvol kratší předstih nebo pozdější čas."
                : "Datum už uplynulo. Vyber budoucí den."}
          </Text>
        </View>
        {!dateError &&
          !occurrence &&
          suggest &&
          pendingAlert(suggest, clock) && (
            <Chip
              label={"Připomenout v den akce v " + suggest.time}
              press={() => change({ lead: 0, time: suggest.time })}
            />
          )}
        {!!error && <Text style={s.bad}>{error}</Text>}
        {blocked && !enabled && <Settings />}
        <PrimaryButton
          title={busy ? "Ukládám…" : "Uložit připomínku"}
          disabled={busy || dateError || !occurrence || !r.label.trim()}
          onPress={() => void save()}
        />
        {existing && (
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            style={s.chip}
            onPress={() =>
              Alert.alert("Smazat připomínku?", caption(r), [
                { text: "Zrušit", style: "cancel" },
                {
                  text: "Smazat",
                  style: "destructive",
                  onPress: () => void save(true),
                },
              ])
            }
          >
            <Text style={s.bad}>Smazat připomínku</Text>
          </Pressable>
        )}
      </ScrollView>
    </Modal>
  );
}
export default function CalendarScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    on?: string;
    id?: string;
    add?: string;
  }>();
  const [now, setNow] = useState(() => new Date());
  const today = dateOf(now);
  const [v, select] = useState(today);
  const [choice, choose] = useState<string>();
  const [q, query] = useState("");
  const [all, setAll] = useState<Reminder[]>([]);
  const [draft, edit] = useState<Reminder>();
  const [choosingKind, showKinds] = useState(false);
  const [enabled, enable] = useState(false);
  const [ready, loaded] = useState(false);
  const [failure, fail] = useState(false);
  const [message, tell] = useState("");
  const generation = useRef(0);
  useEffect(() => {
    if (
      typeof params.on === "string" &&
      /^\d{4}-\d{1,2}-\d{1,2}$/.test(params.on)
    ) {
      const [y, m, d] = params.on.split("-").map(Number);
      if (valid({ y, m, d })) {
        choose(undefined);
        select({ y, m, d });
        query("");
      }
    }
  }, [params.on, params.id]);
  useEffect(() => {
    if (!local) return;
    const load = async () => {
      const token = ++generation.current;
      try {
        const rows = JSON.parse(await local.list());
        const ok = await local.enabled();
        if (token === generation.current) {
          setAll(rows);
          enable(ok);
          loaded(true);
          fail(false);
        }
      } catch {
        if (token === generation.current) {
          fail(true);
          loaded(false);
        }
      }
    };
    void load();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        setNow(new Date());
        void load();
      }
    });
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => {
      generation.current++;
      sub.remove();
      clearInterval(timer);
    };
  }, []);
  const { y, m, d } = v;
  const start = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const end = new Date(y, m, 0).getDate();
  const fest = holiday(y, m, d);
  const selected = all
    .filter((r) => occurs(r, v))
    .sort((a, b) => Number(b.id === params.id) - Number(a.id === params.id));
  const matches = search(q, today);
  const people = Array.from(
    new Set([...selected.map((r) => r.label), ...names(v)]),
  );
  const person = choice && people.includes(choice) ? choice : people[0];
  const chosenEvent = selected.find((r) => r.label === person);
  const sorted = all
    .map((r) => ({ r, n: next(r, now) }))
    .sort(
      (a, b) =>
        (a.n?.date.getTime() ?? Infinity) - (b.n?.date.getTime() ?? Infinity),
    );
  function go(value: Day & { name?: string }) {
    choose(value.name);
    Keyboard.dismiss();
    select({ y: value.y, m: value.m, d: value.d });
    query("");
    tell("");
  }
  function shift(diff: number) {
    const value = dateOf(new Date(y, m - 1 + diff, 1));
    if (valid(value))
      go({ ...value, d: Math.min(d, new Date(value.y, value.m, 0).getDate()) });
  }
  useEffect(() => {
    if (ready && params.add === "1") {
      go(dateOf(new Date()));
      showKinds(true);
      router.setParams({ add: undefined });
    }
  }, [ready, params.add]);
  function add(label: string, kind = "Svátek", annual = true) {
    edit({
      ...v,
      id: makeId(),
      kind,
      label,
      time: initialTime(v, new Date()),
      annual,
      lead: 0,
    });
  }
  async function update(r: Reminder, remove: boolean) {
    if (!local) throw Error();
    const rest = all.filter((row) => row.id !== r.id);
    if (
      !remove &&
      rest.some(
        (a) =>
          a.m === r.m &&
          a.d === r.d &&
          a.kind === r.kind &&
          a.label.toLowerCase() === r.label.toLowerCase() &&
          a.lead === r.lead &&
          a.time === r.time &&
          (occurs(a, r) || occurs(r, a)),
      )
    )
      throw Error("duplicate");
    const items = remove ? rest : [...rest, r];
    generation.current++;
    await local.write(JSON.stringify(items));
    generation.current++;
    setAll(items);
    setNow(new Date());
    edit(undefined);
    if (!remove) {
      enable(true);
      go({ ...r, name: r.label });
    }
    tell(
      remove
        ? "Připomínka smazána."
        : "Uloženo · " +
            caption(r) +
            " · " +
            fmt(dateOf(alarm(r, r.y))) +
            " kolem " +
            alarm(r, r.y).toTimeString().slice(0, 5),
    );
  }
  const create = () =>
    router.push({
      pathname: "/create",
      params: { recipient: person || "" },
    });
  const row = (r: Reminder, detail: string) => (
    <Pressable
      accessibilityRole="button"
      key={r.id}
      style={s.entry}
      onPress={() => edit(r)}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.bold}>{caption(r)}</Text>
        <Text style={s.muted}>{detail}</Text>
      </View>
      <Text style={s.link}>Upravit ›</Text>
    </Pressable>
  );
  return (
    <ScreenContainer tab="calendar">
      <View style={s.row}>
        <Text style={{ color: c.text, fontSize: 30, fontWeight: "900" }}>
          Kalendář
        </Text>
        <Chip label="Dnes" press={() => go(dateOf(new Date()))} />
      </View>
      <TextInput
        accessibilityLabel="Hledat jméno"
        style={s.input}
        placeholderTextColor={c.textMuted}
        placeholder="Najít svátek podle jména"
        value={q}
        onChangeText={query}
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={() => {
          if (matches.length) go(matches[0]);
        }}
      />
      {q.trim().length > 0 ? (
        <View style={{ gap: 10 }}>
          <View style={s.row}>
            <Text style={s.bold}>
              {matches.length ? "Vyber svátek" : "Jméno jsem nenašel"}
            </Text>
            <Chip label="Zavřít" press={() => query("")} />
          </View>
          {matches.map((x) => (
            <Pressable
              key={x.name + fmt(x)}
              style={s.entry}
              onPress={() => go(x)}
              accessibilityRole="button"
            >
              <Text style={s.bold}>{x.name}</Text>
              <Text style={s.link}>{fmt(x)} ›</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <>
          <View style={s.calendarPanel}>
            <View style={s.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Předchozí měsíc"
                style={s.arrow}
                onPress={() => shift(-1)}
              >
                <Text style={s.head}>‹</Text>
              </Pressable>
              <Text style={s.month}>
                {months[m - 1]} {y}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Další měsíc"
                style={s.arrow}
                onPress={() => shift(1)}
              >
                <Text style={s.head}>›</Text>
              </Pressable>
            </View>
            <View style={{ gap: 3 }}>
              <View style={{ flexDirection: "row" }}>
                {["Po", "Út", "St", "Čt", "Pá", "So", "Ne"].map((x, i) => (
                  <Text key={x} style={[s.week, i > 4 && { color: "#ffadd6" }]}>
                    {x}
                  </Text>
                ))}
              </View>
              {Array.from({ length: Math.ceil((start + end) / 7) }, (_, w) => (
                <View key={w} style={{ flexDirection: "row" }}>
                  {Array.from({ length: 7 }, (_, i) => {
                    const num = w * 7 + i - start + 1;
                    if (num < 1 || num > end)
                      return <View key={i} style={{ flex: 1 }} />;
                    const value = { y, m, d: num };
                    const chosen = num === d;
                    const marked = all.some((r) => occurs(r, value));
                    const special = holiday(y, m, num);
                    return (
                      <Pressable
                        key={i}
                        accessibilityRole="button"
                        accessibilityState={{ selected: chosen }}
                        accessibilityLabel={
                          fmt(value) +
                          " " +
                          title(value) +
                          (marked ? ", připomínka" : "")
                        }
                        onPress={() => go(value)}
                        style={[
                          s.cell,
                          fmt(value) === fmt(today) && s.today,
                          chosen && s.active,
                        ]}
                      >
                        <Text
                          style={[
                            s.number,
                            (!!special || i > 4) && { color: "#ffadd6" },
                            chosen && s.dark,
                          ]}
                        >
                          {num}
                        </Text>
                        <Text
                          adjustsFontSizeToFit
                          minimumFontScale={0.82}
                          numberOfLines={1}
                          style={[s.name, chosen && s.dark]}
                        >
                          {names(value).length > 1
                            ? names(value)[0] + " +"
                            : names(value)[0] || special}
                        </Text>
                        {marked && (
                          <View
                            style={[s.dot, chosen && { backgroundColor: c.bg }]}
                          />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          </View>
          {!!message && (
            <Text accessibilityLiveRegion="polite" style={{ color: c.success }}>
              {message}
            </Text>
          )}
          {failure && (
            <Text style={s.bad}>
              Připomínky se nepodařilo načíst. Otevři kalendář znovu.
            </Text>
          )}
          {!local && (
            <Text style={s.muted}>
              Upozornění jsou dostupná v testovací aplikaci pro Android.
            </Text>
          )}
          {ready && all.length > 0 && !enabled && <Settings />}
          <EventCard
            tag={fmt(v) === fmt(today) ? "Dnes" : fmt(v)}
            title={person || title(v) || "Vybraný den"}
            subtitle={
              chosenEvent?.kind || (names(v).length ? "Svátek" : "Událost")
            }
            birthday={chosenEvent?.kind === "Narozeniny"}
            onCreate={create}
            chooser={
              people.length > 1 && (
                <View style={{ gap: 8 }}>
                  <Text style={s.bold}>Komu chceš vytvořit přání?</Text>
                  <View style={s.wrap}>
                    {people.map((name) => (
                      <Chip
                        key={name}
                        label={name}
                        active={name === person}
                        press={() => choose(name)}
                      />
                    ))}
                  </View>
                </View>
              )
            }
          >
            {!!fest && <Text style={s.bold}>{fest}</Text>}
            {names(v).length > 0 && <Text style={s.muted}>Svátek slaví</Text>}
            {names(v).map((name) => (
              <View key={name} style={s.row}>
                <Text style={s.head}>{name}</Text>
                {ready && <Chip label="Připomenout" press={() => add(name)} />}
              </View>
            ))}
            {ready && fest !== "" && (
              <Chip
                label="Připomenout tento den"
                press={() => add(fest, "Vlastní", !fest.startsWith("Vel"))}
              />
            )}
            {selected.map((r) =>
              row(
                r,
                leadLabels[leads.indexOf(r.lead)] +
                  " · " +
                  r.time +
                  (r.annual ? " · ročně" : ""),
              ),
            )}
            {ready && (
              <PrimaryButton
                title="+ Přidat připomínku"
                mode="ghost"
                onPress={() => showKinds(true)}
              />
            )}
          </EventCard>
          <Text style={s.month}>Moje připomínky</Text>
          {!all.length && (
            <Text style={s.muted}>
              Vyber den a klepni na Připomenout. Uložené události najdeš podle
              zelené tečky.
            </Text>
          )}
          {sorted.map(({ r, n }) =>
            row(
              r,
              fmt(eventDay(r, now) ?? r) +
                (n
                  ? "   ·   Upozornění " +
                    fmt(dateOf(n.date)) +
                    " v " +
                    n.date.toTimeString().slice(0, 5)
                  : "   ·   Proběhlo"),
            ),
          )}
          <Text style={s.muted}>
            Připomínky zůstávají v telefonu. Android může oznámení doručit o
            něco později.
          </Text>
        </>
      )}
      {choosingKind && (
        <Modal
          visible
          animationType="slide"
          onRequestClose={() => showKinds(false)}
        >
          <ScrollView
            style={{ backgroundColor: c.bg }}
            contentContainerStyle={s.editor}
          >
            <View style={s.row}>
              <Text style={s.head}>Nová připomínka</Text>
              <Chip label="Zrušit" press={() => showKinds(false)} />
            </View>
            <Text style={s.muted}>Co si chceš připomenout?</Text>
            {[
              ["Narozeniny", "Zadej jméno a datum."],
              ["Svátek", "Najdi datum podle jména."],
              ["Výročí", "Připomeň si společný den."],
              ["Vlastní", "Pojmenuj událost podle sebe."],
            ].map(([kind, detail]) => (
              <Pressable
                key={kind}
                accessibilityRole="button"
                style={s.entry}
                onPress={() => {
                  showKinds(false);
                  add("", kind, kind !== "Vlastní");
                }}
              >
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={s.bold}>{kind}</Text>
                  <Text style={s.muted}>{detail}</Text>
                </View>
                <Text style={s.link}>›</Text>
              </Pressable>
            ))}
          </ScrollView>
        </Modal>
      )}
      {draft && (
        <Editor
          initial={draft}
          existing={all.some((r) => r.id === draft.id)}
          enabled={enabled}
          close={() => edit(undefined)}
          update={update}
        />
      )}
    </ScreenContainer>
  );
}
const s = StyleSheet.create({
  calendarPanel: {
    padding: 10,
    gap: 10,
    backgroundColor: c.panel,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 20,
  },
  editor: {
    padding: 20,
    paddingTop: 36,
    paddingBottom: 56,
    gap: 16,
    width: "100%",
    maxWidth: 580,
    alignSelf: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    flexWrap: "wrap",
  },
  wrap: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  head: { color: c.text, fontSize: 23, fontWeight: "800", flexShrink: 1 },
  month: { color: c.text, fontSize: 19, fontWeight: "700" },
  bold: { color: c.text, fontSize: 16, fontWeight: "700", flexShrink: 1 },
  eye: {
    color: "#ffadd6",
    fontWeight: "800",
    letterSpacing: 1.5,
    fontSize: 13,
  },
  link: { color: "#ebc3ff", fontWeight: "700", fontSize: 14 },
  muted: { color: c.textMuted, lineHeight: 20, fontSize: 14 },
  bad: { color: "#ff9db7" },
  input: {
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.panel,
    borderRadius: 16,
    color: c.text,
    paddingHorizontal: 15,
    paddingVertical: 13,
    fontSize: 16,
  },
  arrow: {
    width: 42,
    height: 44,
    backgroundColor: c.panelAlt,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
  },
  week: {
    flex: 1,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    color: c.textMuted,
    paddingBottom: 5,
  },
  cell: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 51,
    borderRadius: 12,
    paddingBottom: 7,
    borderWidth: 1,
    borderColor: "transparent",
  },
  number: { fontSize: 16, color: c.text, fontWeight: "700" },
  name: {
    fontSize: 10.5,
    color: c.textMuted,
    width: "100%",
    textAlign: "center",
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: c.success,
    position: "absolute",
    bottom: 3,
  },
  today: { borderColor: c.accent },
  panel: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#613975",
    padding: 16,
    gap: 10,
  },
  entry: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: c.panel,
    borderRadius: 15,
    padding: 14,
  },
  notice: { backgroundColor: c.panelAlt, borderRadius: 14, padding: 14 },
  chip: {
    borderRadius: 22,
    borderColor: "#744e95",
    borderWidth: 1,
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  active: { backgroundColor: c.accent, borderColor: c.accent },
  dark: { color: c.bg },
});
