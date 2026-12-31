const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const React = require("react");
const { act, create } = require("react-test-renderer");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
process.env.TZ = "Europe/Prague";
function harness(screen = "CalendarScreen") {
  const data = {
    raw: "[]",
    enabled: true,
    route: null,
    params: { on: "2032-12-24" },
    alert: null,
  };
  const cached = {
    "react-native": {
      ActivityIndicator: "busy",
      Image: "image",
      Alert: {
        alert: (_title, _caption, buttons) => {
          data.alert = buttons;
        },
      },
      AppState: { addEventListener: () => ({ remove() {} }) },
      Platform: { OS: "android", Version: 35 },
      PermissionsAndroid: {
        PERMISSIONS: { POST_NOTIFICATIONS: "push" },
        request: async () => {},
      },
      Keyboard: { dismiss() {} },
      NativeModules: {
        Occasions: {
          list: async () => data.raw,
          enabled: async () => data.enabled,
          write: async (s) => {
            data.raw = s;
          },
          pickTime: async () => "15:25",
        },
      },
      Modal: "modal",
      Pressable: "press",
      ScrollView: "scroll",
      Text: "text",
      TextInput: "input",
      View: "view",
      StyleSheet: { create: (x) => x },
    },
    "expo-linear-gradient": { LinearGradient: "gradient" },
    "expo-status-bar": { StatusBar: () => null },
    "@/services/usePlayer": { usePlayer: () => ({}) },
    "expo-router": {
      useFocusEffect: (cb) => React.useEffect(cb, [cb]),
      useLocalSearchParams: () => data.params,
      useRouter: () => ({
        setParams: (p) => Object.assign(data.params, p),
        push: (s) => (data.route = s),
      }),
    },
    "react-native-safe-area-context": { SafeAreaView: "safe" },
  };
  function local(id) {
    if (id.endsWith(".jpg")) return 1;
    if (id === "@/components/AppChrome")
      return { BrandHeader: () => null, BottomNav: () => null };
    if (cached[id]) return cached[id];
    if (!id.startsWith("@/")) return require(id);
    const base = path.join(__dirname, "../src", id.slice(2));
    const fileName = base + (fs.existsSync(base + ".ts") ? ".ts" : ".tsx");
    const js = ts.transpileModule(fs.readFileSync(fileName, "utf8"), {
      fileName,
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    }).outputText;
    const exports = {};
    new Function("exports", "require", js)(exports, local);
    return (cached[id] = exports);
  }
  let tree;
  const show = () =>
    act(async () => {
      tree = create(React.createElement(local("@/screens/" + screen).default));
    });
  const close = () => act(async () => tree.unmount());
  const click = (label, i = 0) =>
    act(async () => {
      const options = tree.root
        .findAllByType("press")
        .filter(
          (p) =>
            p.props.accessibilityLabel === label ||
            p.findAllByType("text").some((t) => t.children.join("") === label),
        );
      const target = options[i];
      assert.ok(target, "missing " + label);
      assert.ok(!target.props.disabled, "disabled " + label);
      await target.props.onPress();
    });
  const input = (str) =>
    act(async () =>
      tree.root
        .findAllByType("input")
        .filter((x) => x.props.accessibilityLabel !== "Datum")
        .at(-1)
        .props.onChangeText(str),
    );
  const has = (str) =>
    tree.root
      .findAllByType("text")
      .some((t) => t.children.join("").includes(str));
  return { data, local, show, close, click, input, has };
}
const cal = harness().local("@/services/calendar");
test("Jméno nebo svátek pro všech 366 dní, přesné délky měsíců", () => {
  assert.deepEqual(
    cal.days.map((m) => m.length),
    [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
  );
  for (let m = 1; m <= 12; m++)
    for (let d = 1; d <= cal.days[m - 1].length; d++)
      assert.ok(cal.title({ y: 2028, m, d }));
  assert.deepEqual(cal.names({ m: 12, d: 24 }), ["Adam", "Eva"]);
  assert.equal(cal.holiday(2026, 4, 3), "Velký pátek");
  assert.equal(cal.holiday(2027, 3, 29), "Velikonoční pondělí");
  assert.equal(cal.holiday(2028, 4, 17), "Velikonoční pondělí");
});
test("Vyhledávání bez diakritiky, duplicitní Petr a 29. únor", () => {
  const t = { y: 2026, m: 12, d: 16 };
  assert.equal(cal.search("JIRI", t)[0].name, "Jiří");
  assert.deepEqual(
    cal
      .search("Petr", t)
      .filter((x) => x.name === "Petr")
      .map((x) => x.m),
    [2, 6],
  );
  assert.equal(cal.search("horymir", t)[0].y, 2028);
  assert.deepEqual(cal.search("jan", t)[0], {
    y: 2027,
    m: 6,
    d: 24,
    name: "Jan",
  });
});
test("Minulé časy, přelom roku, přestupný rok a letní čas", () => {
  const r = { y: 2027, m: 1, d: 1, lead: 3, time: "09:00", annual: false };
  const now = new Date(2026, 11, 16);
  assert.equal(
    cal.next(r, now).date.getTime(),
    new Date(2026, 11, 29, 9).getTime(),
  );
  assert.equal(cal.next(r, new Date(2026, 11, 29, 9)), undefined);
  assert.equal(
    cal.next({ ...r, annual: true }, new Date(2026, 11, 30)).y,
    2028,
  );
  assert.equal(
    cal.next({ ...r, y: 2028, m: 2, d: 29, annual: true }, new Date(2028, 2, 1))
      .y,
    2032,
  );
  assert.equal(
    cal.next({ ...r, m: 3, d: 29, lead: 1 }, now).date.getHours(),
    9,
  );
});
test("Otevření z oznámení, vytvoření, změna času, obnovení, smazání i přechod na přání", async () => {
  const { data, show, close, has, click, input } = harness();
  await show();
  try {
    assert.ok(has("Štědrý den"));
    await click("Připomenout", 1);
    await input("Eva z práce");
    await click("Den předem");
    await click("Uložit připomínku");
    const first = JSON.parse(data.raw)[0];
    assert.equal(first.label, "Eva z práce");
    assert.equal(first.lead, 1);
    assert.equal(first.annual, true);
    await click("Upravit ›");
    await click("09:00  ›");
    await click("Jen jednou");
    await click("Uložit připomínku");
    const saved = JSON.parse(data.raw);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].time, "15:25");
    assert.equal(saved[0].annual, false);
    await close();
    await show();
    assert.ok(has("Eva z práce"));
    await click("Upravit ›");
    await click("Smazat připomínku");
    await act(async () => data.alert[1].onPress());
    assert.equal(data.raw, "[]");
    await click("Vytvořit přání");
    assert.equal(data.route.pathname, "/create");
  } finally {
    await close();
  }
});
test("Zamítnutí oprávnění, opakování, zákaz duplikátu, další osoba a vlastní událost", async () => {
  const { data, show, close, has, click, input } = harness();
  data.enabled = false;
  await show();
  try {
    await click("Připomenout");
    await click("Uložit připomínku");
    assert.ok(has("zatím neuložila"));
    assert.equal(data.raw, "[]");
    data.enabled = true;
    await click("Uložit připomínku");
    assert.equal(JSON.parse(data.raw).length, 1);
    await click("Připomenout");
    await click("Uložit připomínku");
    assert.ok(has("už máš uloženou"));
    await input("Adam K.");
    await click("Uložit připomínku");
    await click("+ Přidat připomínku");
    await click("Vlastní");
    await input("Koupit dárek");
    await click("Uložit připomínku");
    const saved = JSON.parse(data.raw);
    assert.equal(saved.length, 3);
    assert.equal(saved[2].annual, false);
    assert.equal(saved[2].label, "Koupit dárek");
    await input("jiri");
    await click("Jiří");
    assert.ok(has("24. 4."));
  } finally {
    await close();
  }
});
test("Dnešní svátek po deváté nabízí dnešní čas, budoucí svátky devátou", () => {
  const day = { y: 2026, m: 12, d: 16 };
  assert.equal(cal.initialTime(day, new Date(2026, 11, 16, 19, 55)), "20:05");
  assert.equal(cal.initialTime(day, new Date(2026, 11, 16, 23, 54)), "23:59");
  assert.equal(cal.initialTime(day, new Date(2026, 11, 16, 7, 30)), "09:00");
  assert.equal(
    cal.initialTime({ ...day, d: 17 }, new Date(2026, 11, 16, 19, 10)),
    "09:00",
  );
});

test("Oznámení používá správné schéma nové testovací instalace", () => {
  const app = require("../app.json").expo;
  const before = process.env.M4U_PREVIEW;
  process.env.M4U_PREVIEW = "1";
  const config = require("../app.config.js")({ config: app });
  if (before === undefined) delete process.env.M4U_PREVIEW;
  else process.env.M4U_PREVIEW = before;
  const suffix = config.android.package.split(".").at(-1);
  const kotlin = fs.readFileSync(
    path.join(__dirname, "../plugins/calendar/CalendarPackage.kt"),
    "utf8",
  );
  assert.ok(
    kotlin.includes('endsWith(".' + suffix + '") -> "' + config.scheme + '"'),
  );
});

test("Vyhledané jméno se zachová na všech společných svátcích i vedle jiné uložené události", async () => {
  const { data, show, close, click, input } = harness();
  const day = cal
    .search("Eva", cal.dateOf(new Date()))
    .find((x) => x.name === "Eva");
  data.raw = JSON.stringify([
    {
      ...day,
      id: "birthday",
      kind: "Narozeniny",
      label: "Klára",
      time: "09:00",
      annual: true,
      lead: 0,
    },
  ]);
  await show();
  try {
    let count = 0;
    for (const month of cal.days)
      for (const ns of month)
        for (const name of ns.slice(1)) {
          await input(name);
          await click(name);
          await click("Vytvořit přání");
          assert.equal(data.route.params.recipient, name);
          count++;
        }
    assert.equal(count, 23);
    await click("Adam");
    await click("Vytvořit přání");
    assert.equal(data.route.params.recipient, "Adam");
    await click("Klára");
    await click("Vytvořit přání");
    assert.equal(data.route.params.recipient, "Klára");
  } finally {
    await close();
  }
});
test("Předstih nesmí odsunout zítřejší událost na další rok", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date(2026, 11, 30, 15, 0).getTime(),
  });
  const { data, show, close, click, has } = harness();
  data.params.on = "2026-12-31";
  await show();
  try {
    await click("Připomenout");
    await click("3 dny předem");
    assert.ok(has("už uplynul"));
    assert.equal(data.raw, "[]");
    await click("Připomenout v den akce v 09:00");
    await click("Uložit připomínku");
    const [saved] = JSON.parse(data.raw);
    assert.deepEqual(
      [saved.y, saved.m, saved.d, saved.lead],
      [2026, 12, 31, 0],
    );
  } finally {
    await close();
  }
});
test("Termín události a čas upozornění se počítají zvlášť, včetně 29. února", () => {
  const now = new Date(2026, 11, 31, 10);
  for (const annual of [true, false]) {
    const r = { annual, y: 2027, m: 1, d: 1, time: "09:00", lead: 3 };
    assert.deepEqual(cal.eventDay(r, now), { y: 2027, m: 1, d: 1 });
    assert.equal(cal.pendingAlert(r, now), undefined);
    assert.equal(cal.pendingAlert({ ...r, lead: 0 }, now).y, 2027);
  }
  assert.equal(
    cal.eventDay({ annual: true, y: 2024, m: 2, d: 29 }, now).y,
    2028,
  );
});
test("Další dnešní oslavenci mají na domovské obrazovce vlastní přání", async () => {
  const { data, show, close, click, has } = harness("HomeScreen");
  data.raw = JSON.stringify(
    ["Bára", "Karel", "Klára"].map((label, id) => ({
      ...cal.dateOf(new Date()),
      id: String(id),
      label,
      kind: "Narozeniny",
      annual: true,
      lead: 0,
      time: "09:00",
    })),
  );
  await show();
  try {
    assert.ok(has("Bára") && has("Karel") && has("Klára"));
    await click("Karel");
    assert.equal(data.route.params.recipient, "Karel");
    await click("Klára");
    assert.equal(data.route.params.recipient, "Klára");
  } finally {
    await close();
  }
});
test("Nová připomínka z domova, svátek přes jméno a doplnění data", async (t) => {
  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date(2026, 11, 31, 10, 0).getTime(),
  });
  const { data, show, close, click, input, has } = harness();
  data.params = { add: "1" };
  await show();
  try {
    assert.ok(has("Co si chceš připomenout?"));
    await click("Svátek");
    await input("Běl");
    await click("Běla");
    await click("Den předem");
    await click("Uložit připomínku");
    const [r] = JSON.parse(data.raw);
    assert.deepEqual(
      [r.label, r.y, r.m, r.d, r.lead],
      ["Běla", 2027, 1, 21, 1],
    );
  } finally {
    await close();
  }
});
