import { Audio } from 'expo-av';
import { useFocusEffect } from 'expo-router';
import { useState, useCallback, useRef } from 'react';

// Only the latest request may start playback, including after a navigation.
export function usePlayer() {
  const gen = useRef(0);
  const player = useRef<Audio.Sound | null>(null);
  const [active, setActive] = useState('');
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState('');
  const [position, setPosition] = useState(0);
  const stop = useCallback(async () => {
    gen.current++;
    const old = player.current;
    player.current = null;
    setLoading(false);
    setActive('');
    setProblem('');
    setPosition(0);
    if (old) {
      old.setOnPlaybackStatusUpdate(null);
      await old.unloadAsync().catch(() => {});
    }
  }, []);
  useFocusEffect(
    useCallback(
      () => () => {
        void stop();
      },
      [stop],
    ),
  );
  async function toggle(id: string, uri: string) {
    const same = active === id;
    const cleanup = stop();
    const token = gen.current;
    if (same) return cleanup;
    setLoading(true);
    setActive(id);
    await cleanup;
    if (token !== gen.current) return;
    let sound: Audio.Sound | undefined;
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
      if (token !== gen.current) return;
      sound = new Audio.Sound();
      await sound.loadAsync({ uri }, { progressUpdateIntervalMillis: 300 });
      if (token !== gen.current) {
        await sound.unloadAsync();
        return;
      }
      player.current = sound;
      sound.setOnPlaybackStatusUpdate((s) => {
        if (token !== gen.current) return;
        if (s.isLoaded) {
          setPosition(s.positionMillis / (s.durationMillis || 1));
          if (s.didJustFinish) void stop();
        } else if (s.error) {
          void stop();
          setProblem('Přehrávání se přerušilo. Zkus to znovu.');
        }
      });
      await sound.playAsync();
      if (token === gen.current) setLoading(false);
    } catch {
      if (token !== gen.current) return;
      if (sound && player.current !== sound) void sound.unloadAsync().catch(() => {});
      void stop();
      setProblem('Zvuk se nepodařilo přehrát. Zkontroluj připojení a zkus to znovu.');
    }
  }
  return { stop, toggle, active, loading, problem, position };
}
