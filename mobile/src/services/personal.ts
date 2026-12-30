import * as FS from "expo-file-system";
import type { LibraryTrack } from "@/types/api";
export type SavedGreeting = {
  link: string;
  label: string;
  note: string;
  created: number;
};
type Personal = { favorites: LibraryTrack[]; history: SavedGreeting[] };
const initial = (): Personal => ({ favorites: [], history: [] });
const path = FS.documentDirectory
  ? FS.documentDirectory + "melody4u-personal-v1.json"
  : undefined;
let pending: Promise<unknown> = Promise.resolve();
export async function readPersonal(): Promise<Personal> {
  if (!path) return initial();
  try {
    const x = JSON.parse(await FS.readAsStringAsync(path));
    return {
      favorites: Array.isArray(x.favorites) ? x.favorites : [],
      history: Array.isArray(x.history) ? x.history : [],
    };
  } catch {
    return initial();
  }
}
function write(fn: (x: Personal) => Personal): Promise<Personal> {
  const job = pending
    .catch(() => {})
    .then(async () => {
      const x = fn(await readPersonal());
      if (path) await FS.writeAsStringAsync(path, JSON.stringify(x));
      return x;
    });
  pending = job;
  return job;
}
export function toggleFavorite(track: LibraryTrack) {
  return write((x) => ({
    ...x,
    favorites: x.favorites.some((t) => t.key === track.key)
      ? x.favorites.filter((t) => t.key !== track.key)
      : [track, ...x.favorites],
  }));
}
export function rememberGreeting(item: SavedGreeting) {
  return write((x) => ({
    ...x,
    history: [item, ...x.history.filter((h) => h.link !== item.link)].slice(
      0,
      100,
    ),
  }));
}
export function deleteGreeting(link: string) {
  return write((x) => ({
    ...x,
    history: x.history.filter((h) => h.link !== link),
  }));
}

export type Draft = {
  recipient: string;
  note: string;
  voice: Omit<import("@/types/create").RenderRequestPayload, "selectedTrack">;
  track?: LibraryTrack;
};
const draftPath = FS.documentDirectory
  ? FS.documentDirectory + "melody4u-draft.json"
  : undefined;
export async function readDraft(): Promise<Draft | undefined> {
  if (!draftPath) return;
  try {
    const x = JSON.parse(await FS.readAsStringAsync(draftPath)) as Draft;
    if (
      x.voice?.voiceUri?.startsWith(
        (FS.documentDirectory || "invalid") + "m4u-draft-",
      ) &&
      (await FS.getInfoAsync(x.voice.voiceUri)).exists
    )
      return x;
  } catch {}
}
export async function saveDraft(item: Draft) {
  if (!draftPath || !FS.documentDirectory) throw Error("storage");
  const old = await readDraft();
  const dst = FS.documentDirectory + "m4u-draft-" + Date.now() + "-" + Math.random().toString(36).slice(2) + ".audio";
  await FS.copyAsync({ from: item.voice.voiceUri, to: dst });
  try {
    await FS.writeAsStringAsync(
      draftPath,
      JSON.stringify({ ...item, voice: { ...item.voice, voiceUri: dst } }),
    );
  } catch (e) {
    await FS.deleteAsync(dst, { idempotent: true }).catch(() => {});
    throw e;
  }
  if (old)
    await FS.deleteAsync(old.voice.voiceUri, { idempotent: true }).catch(
      () => {},
    );
  return { ...item.voice, voiceUri: dst };
}
export async function clearDraft() {
  if (!draftPath) return;
  const old = await readDraft();
  await FS.deleteAsync(draftPath, { idempotent: true });
  if (old) await FS.deleteAsync(old.voice.voiceUri, { idempotent: true });
}
