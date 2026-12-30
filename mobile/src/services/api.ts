import * as FileSystem from 'expo-file-system';
import { API_BASE, toAbsoluteApiUrl } from '@/services/config';
import type { RenderRequestPayload, RenderResult } from '@/types/create';
import type { LibraryTrack, Plan, ShareState } from '@/types/api';

const CACHE_BASE = FileSystem.documentDirectory || FileSystem.cacheDirectory || '';
const LIBRARY_CACHE_FILE = `${CACHE_BASE}m4u-library-cache.json`;

let inMemoryLibraryCache: LibraryTrack[] = [];

async function request(url: string, options: RequestInit = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120000);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function parseJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json() as Promise<T>;
}

async function writeLibraryCache(tracks: LibraryTrack[]): Promise<void> {
  inMemoryLibraryCache = tracks;
  try {
    await FileSystem.writeAsStringAsync(LIBRARY_CACHE_FILE, JSON.stringify(tracks));
  } catch {
    // cache write failures should never block flow
  }
}

async function readLibraryCacheFromDisk(): Promise<LibraryTrack[]> {
  try {
    const file = await FileSystem.readAsStringAsync(LIBRARY_CACHE_FILE);
    const parsed = JSON.parse(file) as LibraryTrack[];
    if (Array.isArray(parsed)) return parsed.filter((track) => !!track?.key);
  } catch {
    // missing cache is expected on first app run
  }
  return [];
}

export async function uploadAudio(formData: FormData): Promise<string> {
  const response = await request(`${API_BASE}/api/upload`, { method: 'POST', body: formData });
  const data = await parseJson<{ ok?: boolean; key?: string; error?: string }>(response);
  if (!data?.ok || !data?.key) throw new Error(data?.error || 'upload_failed');
  return data.key;
}

export async function fetchLibrary(): Promise<LibraryTrack[]> {
  const response = await request(`${API_BASE}/api/library`);
  const data = await parseJson<{ ok?: boolean; tracks?: LibraryTrack[]; error?: string }>(response);
  // Current API returns {items, tracks, meta} with no "ok" flag.
  if (data?.ok === false || !Array.isArray(data?.tracks)) throw new Error('library_failed');
  const tracks = data.tracks.filter((t) => typeof t?.key === 'string' && t.key.trim());
  if (!tracks.length) throw new Error('library_empty');
  await writeLibraryCache(tracks);
  return tracks;
}

export async function getCachedLibrary(): Promise<LibraryTrack[]> {
  if (inMemoryLibraryCache.length) return inMemoryLibraryCache;
  const cached = await readLibraryCacheFromDisk();
  inMemoryLibraryCache = cached;
  return cached;
}

export async function fetchLibraryWithCache(): Promise<{
  cached: LibraryTrack[];
  fresh: LibraryTrack[];
}> {
  const cached = await getCachedLibrary();

  try {
    const fresh = await fetchLibrary();
    return { cached, fresh };
  } catch (error) {
    if (cached.length > 0) return { cached, fresh: cached };
    throw error;
  }
}

export async function renderGreeting(voiceKey: string, musicKey: string): Promise<string> {
  const response = await request(`${API_BASE}/api/render`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voiceKey, musicKey }),
  });
  const data = await parseJson<{
    ok?: boolean;
    outKey?: string;
    voiceDurationSec?: number;
    musicDurationSec?: number;
    error?: string;
  }>(response);
  if (!data?.ok || !data?.outKey) throw new Error(data?.error || 'render_failed');
  // The current server mixes to the length of the music. Do not send a cut-off voice.
  if (data.voiceDurationSec && data.musicDurationSec && data.voiceDurationSec > data.musicDurationSec) {
    throw new Error('music_too_short');
  }
  return data.outKey;
}

export async function createShare(outKey: string, tier = 'free'): Promise<string> {
  const response = await request(`${API_BASE}/api/share`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ outKey, tier }),
  });
  const data = await parseJson<{ ok?: boolean; created?: { id?: string }; id?: string; error?: string }>(
    response,
  );
  const id = data?.created?.id || data?.id;
  if (!data?.ok || !id || !/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error(data?.error || 'share_failed');
  return id;
}

export async function submitRenderRequest(
  payload: RenderRequestPayload,
  onStage?: (s: string) => void,
): Promise<RenderResult> {
  const formData = new FormData();

  formData.append('file', {
    uri: payload.voiceUri,
    name: payload.voiceName,
    type: payload.voiceMime,
  } as unknown as Blob);

  onStage?.('Odesílám hlas…');
  const voiceKey = await uploadAudio(formData);
  onStage?.('Spojuji hlas s hudbou…');
  const outKey = await renderGreeting(voiceKey, payload.selectedTrack.key);
  onStage?.('Připravuji odkaz…');
  const shareId = await createShare(outKey, 'free');

  return {
    shareId,
    outKey,
    shareLink: `https://melody4u.com/#/p/${shareId}`,
  };
}

export async function fetchShareState(shareId: string): Promise<ShareState> {
  const response = await request(`${API_BASE}/api/p/${encodeURIComponent(shareId)}`);
  const data = await parseJson<ShareState & { error?: string }>(response);
  if (!data?.ok) throw new Error(data?.error || 'share_state_failed');
  return data;
}

export async function consumeShare(shareId: string): Promise<ShareState> {
  const response = await request(`${API_BASE}/api/p/${encodeURIComponent(shareId)}/consume`, {
    method: 'POST',
  });
  const data = await parseJson<ShareState & { error?: string }>(response);
  if (!data?.ok) throw new Error(data?.error || 'consume_failed');
  return data;
}

export function getPlayableUrl(payload: ShareState & { audioUrl?: string }): string {
  return toAbsoluteApiUrl(
    payload.ticketUrl || payload.directUrl || payload.mediaUrl || payload.audioUrl || '',
  );
}

export function getPlans(): Plan[] {
  return [
    {
      id: 'free',
      name: 'Free',
      priceLabel: '0 Kč',
      status: 'active',
      description: 'Příjemce může poslouchat opakovaně po dobu 24 hodin od vytvoření odkazu.',
    },
    {
      id: 'standard',
      name: 'Standard',
      priceLabel: 'Brzy',
      status: 'preparing',
      description: 'Pro přání, která chceš uchovat déle.',
    },
    {
      id: 'vip',
      name: 'VIP',
      priceLabel: 'Brzy',
      status: 'preparing',
      description: 'Další možnosti pro výjimečné příležitosti.',
    },
  ];
}
