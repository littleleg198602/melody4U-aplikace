const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const React = require("react");
const { act, create } = require("react-test-renderer");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const example = {
  tracks: [
    {
      key: "library/a.mp3",
      title: "Vánoce",
      previewUrl: "/api/media/library%2Fa.mp3",
    },
  ],
  meta: { total: 1 },
};
const library = process.env.M4U_FIXTURE
  ? JSON.parse(fs.readFileSync(process.env.M4U_FIXTURE))
  : example;

function setup({
  media = example,
  locked = false,
  granted = true,
  recipient = "",
} = {}) {
  const calls = [],
    plays = [],
    shared = [],
    copied = [];
  const handlers = {
    "/api/library": media,
    "/api/upload": { ok: true, key: "voice" },
    "/api/render": { ok: true, outKey: "out/a.mp3" },
    "/api/share": { ok: true, created: { id: "abc" } },
    "/api/p/abc": { ok: true, remaining: null, locked },
    "/api/p/abc/consume": { ok: true, ticketUrl: "/api/media/out%2Fa.mp3" },
  };
  async function fetch(url, options) {
    const key = new URL(url).pathname;
    calls.push([key, options.body]);
    const data = handlers[key];
    if (!data) throw Error("offline");
    return { ok: !data.http, status: data.http || 200, json: async () => data };
  }
  class FormData {
    append(key, file) {
      this[key] = file;
    }
  }
  class Sound {
    async loadAsync({ uri }) {
      this.uri = uri;
    }
    async playAsync() {
      plays.push(this.uri);
    }
    async unloadAsync() {}
    setOnPlaybackStatusUpdate() {}
  }
  class Recording {
    async prepareToRecordAsync() {}
    async startAsync() {}
    setOnRecordingStatusUpdate() {}
    async stopAndUnloadAsync() {
      return { durationMillis: 1500 };
    }
    getURI() {
      return "file:///local.m4a";
    }
  }
  const mocks = {
    "expo-av": {
      Audio: {
        Sound,
        Recording,
        RecordingOptionsPresets: {},
        setAudioModeAsync: async () => {},
        requestPermissionsAsync: async () => ({ granted }),
      },
    },
    "expo-router": {
      useLocalSearchParams: () => ({ id: "abc", recipient }),
      useFocusEffect: (cb) => React.useEffect(cb, [cb]),
    },
    "expo-document-picker": {
      getDocumentAsync: async () => ({
        assets: [
          { name: "a.wav", uri: "file:///a.wav", mimeType: "audio/wav" },
        ],
      }),
    },
    "expo-clipboard": {
      setStringAsync: async (s) => {
        copied.push(s);
        return true;
      },
    },
    "expo-file-system": {
      readAsStringAsync: async () => "[]",
      writeAsStringAsync: async () => {},
    },
    "react-native-safe-area-context": { SafeAreaView: "safe" },
    "react-native": {
      ActivityIndicator: "spinner",
      Image: "image",
      Linking: { openURL: async () => {} },
      AppState: { addEventListener: () => ({ remove() {} }) },
      Share: { share: async (v) => shared.push(v) },
      Pressable: "press",
      Text: "text",
      View: "view",
      ScrollView: "scroll",
      TextInput: "input",
      StyleSheet: { create: (x) => x },
    },
  };
  function local(id) {
    if (id.endsWith(".jpg")) return 1;
    if (id === "@/components/AppChrome")
      return { BrandHeader: () => null, BottomNav: () => null };
    if (mocks[id]) return mocks[id];
    if (!id.startsWith("@/")) return require(id);
    const base = path.join(__dirname, "../src", id.slice(2));
    const filename = base + (fs.existsSync(base + ".ts") ? ".ts" : ".tsx");
    const js = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      fileName: filename,
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
      },
    }).outputText;
    const exports = {};
    new Function("exports", "require", "fetch", "FormData", js)(
      exports,
      local,
      fetch,
      FormData,
    );
    return (mocks[id] = exports);
  }
  let tree;
  const show = async (name) =>
    act(async () => {
      tree = create(React.createElement(local("@/screens/" + name).default));
    });
  const close = () =>
    act(async () => {
      tree.unmount();
    });
  const button = (s) =>
    tree.root
      .findAllByType("press")
      .find((p) =>
        p.findAllByType("text").some((x) => x.children.join("").includes(s)),
      );
  const click = async (s) => {
    const b = button(s);
    assert.ok(b, "Missing " + s);
    assert.ok(!b.props.disabled, s);
    await act(async () => {
      await b.props.onPress();
    });
  };
  const input = (value) =>
    act(async () => {
      tree.root.findByType("input").props.onChangeText(value);
    });
  return {
    hasText: (x) =>
      tree.root
        .findAllByType("text")
        .some((t) => t.children.join("").includes(x)),
    api: local("@/services/api"),
    handlers,
    show,
    close,
    button,
    click,
    input,
    plays,
    calls,
    shared,
    copied,
  };
}
test("Produkční formát knihovny bez ok a obnova z cache", async () => {
  const { api, handlers } = setup({ media: library });
  const tracks = await api.fetchLibrary();
  assert.equal(tracks.length, library.tracks.length);
  handlers["/api/library"] = null;
  assert.deepEqual((await api.fetchLibraryWithCache()).fresh, tracks);
  console.log("Ověřeno skladeb", tracks.length);
});
test("Neplatná odpověď ani HTTP chyba se neuloží", async () => {
  const { api, handlers } = setup({
    media: { ok: false, tracks: example.tracks },
  });
  await assert.rejects(api.fetchLibrary());
  handlers["/api/library"] = { http: 500, ...example };
  await assert.rejects(api.fetchLibrary());
  assert.deepEqual(await api.getCachedLibrary(), []);
});
test("Soubor, poslech, hledání, věnování, zpráva a kopie bez consume", async () => {
  const c = setup();
  await c.show("CreateScreen");
  assert.ok(c.button("Vybrat hudbu").props.disabled);
  await c.click("Vybrat zvukový");
  await c.click("Poslechnout hlas");
  await c.click("Vybrat hudbu");
  await c.input("vanoce");
  await c.click("▶");
  await c.click("Vybrat skladbu");
  await c.click("Zkontrolovat");
  await c.input("Pro tebe");
  await c.click("Vytvořit přání");
  await c.click("Sdílet přání");
  await c.click("Kopírovat");
  assert.deepEqual(
    c.calls.map((x) => x[0]),
    ["/api/library", "/api/upload", "/api/render", "/api/share"],
  );
  assert.equal(c.calls[1][1].file.name, "a.wav");
  assert.equal(c.calls[1][1].file.type, "audio/wav");
  assert.deepEqual(JSON.parse(c.calls[2][1]), {
    voiceKey: "voice",
    musicKey: "library/a.mp3",
  });
  assert.deepEqual(JSON.parse(c.calls[3][1]), {
    outKey: "out/a.mp3",
    tier: "free",
  });
  assert.deepEqual(c.copied, ["https://melody4u.com/#/p/abc"]);
  assert.equal(c.shared[0].message, "Pro tebe\n" + c.copied[0]);
  assert.equal(c.plays.length, 2);
  await c.click("Další přání");
  assert.ok(c.button("Vybrat hudbu").props.disabled);
  await c.close();
});
test("Nahrávání, chyba mixu a opakování bez povinného textu", async () => {
  const c = setup();
  await c.show("CreateScreen");
  await c.click("Nahrát hlas");
  assert.ok(!c.button("Vybrat zvukový"));
  assert.ok(c.button("Vybrat hudbu").props.disabled);
  await c.click("Zastavit");
  await c.click("Vybrat hudbu");
  await c.click("Vybrat skladbu");
  await c.click("Zkontrolovat");
  c.handlers["/api/render"] = { ok: false };
  await c.click("Vytvořit přání");
  assert.ok(!c.calls.some((x) => x[0] === "/api/share"));
  c.handlers["/api/render"] = { ok: true, outKey: "out/a.mp3" };
  await c.click("Vytvořit přání");
  assert.ok(c.button("Sdílet přání"));
  await c.close();
});
test("Odmítnutý mikrofon umožní pokračovat souborem", async () => {
  const c = setup({ granted: false });
  await c.show("CreateScreen");
  await c.click("Nahrát hlas");
  assert.ok(c.button("Vybrat hudbu").props.disabled);
  await c.click("Vybrat zvukový");
  assert.ok(!c.button("Vybrat hudbu").props.disabled);
  await c.close();
});
test("Platný odkaz se spustí jen po kliknutí", async () => {
  const c = setup();
  await c.show("ShareScreen");
  assert.equal(c.calls.length, 1);
  assert.equal(c.plays.length, 0);
  await c.click("Přehrát přání");
  assert.equal(c.calls[1][0], "/api/p/abc/consume");
  assert.ok(c.plays[0].endsWith("/api/media/out%2Fa.mp3"));
  await c.click("Zastavit");
  assert.equal(c.calls.length, 2);
  await c.close();
});
test("Expirované přání nelze přehrát", async () => {
  const c = setup({ locked: true });
  await c.show("ShareScreen");
  assert.ok(!c.button("Přehrát přání"));
  assert.equal(c.calls.length, 1);
  await c.close();
});
test("Aktivní je pouze Free", () =>
  assert.deepEqual(
    setup()
      .api.getPlans()
      .filter((p) => p.status === "active")
      .map((p) => p.id),
    ["free"],
  ));
test("Příliš krátká hudba nesmí vytvořit odkaz na useknutý vzkaz", async () => {
  const c = setup();
  c.handlers["/api/render"] = {
    ok: true,
    outKey: "out/a.mp3",
    voiceDurationSec: 8,
    musicDurationSec: 3,
  };
  await assert.rejects(
    c.api.submitRenderRequest({
      voiceUri: "file:///test.wav",
      voiceName: "test.wav",
      voiceMime: "audio/wav",
      selectedTrack: example.tracks[0],
    }),
    /music_too_short/,
  );
  assert.equal(c.calls.length, 2);
});
test("Pomalé načítání nesmí způsobit dvojité odeslání", async () => {
  const c = setup();
  await c.show("CreateScreen");
  await c.click("Vybrat zvukový");
  await c.click("Vybrat hudbu");
  await c.click("Vybrat skladbu");
  await c.click("Zkontrolovat");
  const press = c.button("Vytvořit přání").props.onPress;
  await act(async () => {
    await Promise.all([press(), press()]);
  });
  assert.equal(c.calls.filter((x) => x[0] === "/api/share").length, 1);
  await c.close();
});

test("Hudba jako první, návrat k hlasu a kontrola bez dvojího výběru", async () => {
  const c = setup({ recipient: "Eva" });
  await c.show("CreateScreen");
  await c.click("Nejdřív vybrat hudbu");
  await c.click("Vybrat skladbu");
  await c.click("Pokračovat k nahrávání");
  await c.click("Vybrat zvukový");
  assert.ok(c.hasText("Eva"));
  assert.ok(c.hasText("Příjemce přání"));
  assert.ok(!c.hasText("Pro Eva"));
  assert.ok(c.hasText("Vybraná skladba"));
  await c.click("Přejít na náhled");
  assert.ok(c.hasText("Náhled přání"));
  await c.click("Přehrát vzkaz");
  await c.click("Přehrát ukázku skladby");
  assert.equal(c.plays.length, 2);
  await c.click("Vytvořit přání");
  assert.equal(c.calls.filter((x) => x[0] === "/api/share").length, 1);
  await c.click("Další přání");
  assert.ok(!c.hasText("Eva"));
  assert.ok(!c.hasText("Vybraná skladba"));
  await c.close();
});
