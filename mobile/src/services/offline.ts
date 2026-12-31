import * as FS from "expo-file-system";
import { NativeModules } from "react-native";
import { API_BASE } from "@/services/config";
import { getCachedLibrary, fetchLibrary } from "@/services/api";
import type { LibraryTrack } from "@/types/api";

export const seed: LibraryTrack[] = require("@/services/seed.json");
const dir = FS.documentDirectory + "m4u-music/";
const pref = dir + "wifi";
const native = NativeModules.PhoneMix;
type State = {
  tracks: LibraryTrack[];
  ready: Set<string>;
  enabled: boolean;
  running: boolean;
  status: string;
};
let state: State = {
  tracks: seed,
  ready: new Set(),
  enabled: false,
  running: false,
  status: "",
};
let initialized: Promise<void> | undefined;
let lastCheck = 0;
const listeners = new Set<(s: State) => void>();
const pending = new Map<string, Promise<string>>();
const files = new Map<string, string>();
function update(p: Partial<State>) {
  state = { ...state, ...p };
  listeners.forEach((f) => f(state));
}
export function watchMusic(fn: (s: State) => void) {
  listeners.add(fn);
  fn(state);
  void init().catch(() => update({ status: "Úložiště není dostupné." }));
  return () => {
    listeners.delete(fn);
  };
}
export function libraryState() {
  return state;
}
function base(key: string) {
  // Escape separators and percent signs a second time for file:// URLs.
  const id = encodeURIComponent(key).replace(/_/g, "_u").replace(/%/g, "_p");
  if (id.length > 180 || !key.startsWith("library/")) throw Error("key");
  return id + "__";
}
function rev(t: LibraryTrack) {
  return (
    (t.revision || "seed").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 55) || "seed"
  );
}
function init() {
  if (!initialized)
    initialized = (async () => {
      await FS.makeDirectoryAsync(dir, { intermediates: true });
      const names = await FS.readDirectoryAsync(dir);
      const cached = await getCachedLibrary();
      const tracks = cached.length ? cached : seed;
      for (const name of names.filter((n) => n.endsWith(".part")))
        await FS.deleteAsync(dir + name, { idempotent: true }).catch(() => {});
      for (const t of tracks) {
        try {
          const prefix = base(t.key);
          const match =
            names.find((n) => n === prefix + rev(t) + ".mp3") ||
            names.find((n) => n.startsWith(prefix) && n.endsWith(".mp3"));
          if (match) files.set(t.key, dir + match);
        } catch {}
      }
      update({
        tracks,
        enabled: names.includes("wifi"),
        ready: new Set(files.keys()),
      });
    })().catch((e) => {
      initialized = undefined;
      throw e;
    });
  return initialized;
}
export async function localTrack(
  item: LibraryTrack,
  refresh = false,
): Promise<string> {
  await init();
  const t = state.tracks.find((x) => x.key === item.key) || item;
  const dst = dir + base(t.key) + rev(t) + ".mp3";
  const old = files.get(t.key);
  if (old && (!refresh || old === dst || !t.revision)) {
    const info = await FS.getInfoAsync(old);
    if (
      info.exists &&
      info.size > 0 &&
      (!t.size || old !== dst || info.size === t.size)
    )
      return old;
    files.delete(t.key);
    update({ ready: new Set(files.keys()) });
  }
  const inFlight = pending.get(t.key);
  if (inFlight) return inFlight;
  const job = (async () => {
    if (!(await native?.wifi())) throw Error("wifi");
    if ((await FS.getFreeDiskStorageAsync()) < (t.size || 12000000) + 30000000)
      throw Error("space");
    const tmp = dst + ".part";
    try {
      const r = await FS.downloadAsync(
        API_BASE + "/api/media/" + encodeURIComponent(t.key),
        tmp,
      );
      const f = await FS.getInfoAsync(tmp);
      if (
        r.status !== 200 ||
        !f.exists ||
        f.size < 128 ||
        (t.size && f.size !== t.size) ||
        /html|json|xml/i.test(r.mimeType || "")
      )
        throw Error("download");
      const head = await FS.readAsStringAsync(tmp, {
        encoding: FS.EncodingType.Base64,
        position: 0,
        length: 3,
      });
      if (!/^(SUQz|\/[+\/89][A-Za-z0-9+/]|\/v[+\/89A-Za-z0-9])/.test(head))
        throw Error("audio");
      await FS.moveAsync({ from: tmp, to: dst });
      files.set(t.key, dst);
      update({ ready: new Set(files.keys()) });
      if (old && old !== dst)
        await FS.deleteAsync(old, { idempotent: true }).catch(() => {});
      return dst;
    } finally {
      await FS.deleteAsync(tmp, { idempotent: true }).catch(() => {});
    }
  })();
  pending.set(t.key, job);
  try {
    return await job;
  } finally {
    pending.delete(t.key);
  }
}
export async function syncMusic(action: "auto" | "start" | "pause" = "auto") {
  try {
    await init();
    if (action === "pause") {
      await FS.deleteAsync(pref, { idempotent: true });
      update({ enabled: false, status: "Automatické stahování vypnuto." });
      return;
    }
    if (action === "start") {
      await FS.writeAsStringAsync(pref, "1");
      update({ enabled: true });
    }
    if (
      !state.enabled ||
      state.running ||
      (action === "auto" && Date.now() - lastCheck < 900000)
    )
      return;
    if (!(await native?.wifi())) {
      update({ status: "Čekám na neměřenou Wi-Fi." });
      return;
    }
    if (state.running || !state.enabled) return;
    update({ running: true, status: "Kontroluji nové skladby…" });
    try {
      let fresh = true;
      const tracks = await fetchLibrary().catch(() => {
        fresh = false;
        return state.tracks;
      });
      update({ tracks });
      let errors = 0;
      for (const [i, t] of tracks.entries()) {
        if (!state.enabled) return;
        update({
          status: "Kontroluji a ukládám · " + (i + 1) + " / " + tracks.length,
        });
        try {
          await localTrack(t, true);
        } catch (e) {
          if (e instanceof Error && ["wifi", "space"].includes(e.message))
            throw e;
          if (++errors >= 3) break;
        }
      }
      if (!state.enabled) return;
      if (!errors && fresh) lastCheck = Date.now();
      update({
        status: errors
          ? "Některé skladby chybí. Zkus aktualizaci znovu."
          : fresh
            ? "Hudba je připravená offline."
            : "Novinky se nepodařilo ověřit.",
      });
    } finally {
      update({ running: false });
    }
  } catch (e) {
    update({ status: musicError(e) || "Stažení se nezdařilo. Zkus to znovu." });
  }
}
export function musicError(e: unknown) {
  const s = (e as Error)?.message;
  if (s === "wifi")
    return "Skladba ještě není v telefonu. Připoj se k neměřené Wi-Fi.";
  if (s === "space")
    return "V telefonu není dost volného místa pro další skladbu.";
  if (s === "music_too_short")
    return "Hudba je kratší než vzkaz. Vyber delší skladbu nebo posuň začátek hlasu.";
  if (s === "download" || s === "audio")
    return "Skladbu se nepodařilo stáhnout. Zkus jinou nebo zkontroluj Wi-Fi.";
  return "";
}
export async function mixLocal(
  voice: string,
  t: LibraryTrack,
  gain: number,
  delay: number,
): Promise<string> {
  const song = await localTrack(t);
  return native.mix(voice, song, gain / 100, delay);
}
export function removeMix(uri: string) {
  if (uri.startsWith((FS.cacheDirectory || "invalid") + "greeting-"))
    void FS.deleteAsync(uri, { idempotent: true }).catch(() => {});
}
