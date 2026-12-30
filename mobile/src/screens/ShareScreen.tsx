import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import ScreenContainer from '@/components/ScreenContainer';
import PrimaryButton from '@/components/PrimaryButton';
import { consumeShare, fetchShareState, getPlayableUrl } from '@/services/api';
import { usePlayer } from '@/services/usePlayer';
import { colors } from '@/theme/colors';
import type { ShareState } from '@/types/api';

export default function ShareScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Recipient key={String(id)} id={typeof id === 'string' ? id : ''} />;
}

function Recipient({ id }: { id: string }) {
  const [info, setInfo] = useState<ShareState>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const guard = useRef(false);
  const alive = useRef(true);
  const audio = usePlayer();
  const valid = /^[a-zA-Z0-9_-]+$/.test(id);
  const blocked = !info || info.locked || info.remaining === 0 || info.media_ready === false;

  useEffect(() => {
    alive.current = true;
    void refresh();
    return () => {
      alive.current = false;
    };
  }, []);

  async function refresh() {
    if (guard.current) return;
    guard.current = true;
    setBusy(true);
    setError('');
    setInfo(undefined);
    try {
      if (!valid) {
        setError('Neplatný odkaz.');
        return;
      }
      setInfo(await fetchShareState(id));
    } catch {
      setError('Přání se nepodařilo načíst. Zkontroluj odkaz a připojení.');
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }
  async function play() {
    if (audio.active) {
      await audio.stop();
      return;
    }
    if (blocked || guard.current) return;
    guard.current = true;
    setBusy(true);
    setError('');
    try {
      const data = await consumeShare(id);
      if (!alive.current) return;
      const url = getPlayableUrl(data);
      if (!url) throw new Error();
      setInfo((old) => ({ ...old, ...data }));
      setBusy(false);
      await audio.toggle(id, url);
    } catch (e) {
      if (String(e).includes('403')) setInfo({ ok: true, locked: true });
      else setError('Přehrávání se nepodařilo spustit. Zkus to znovu.');
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }
  const status = info?.locked
    ? 'Platnost přání vypršela.'
    : info?.remaining === 0
      ? 'Nezbývá žádné přehrání.'
      : info?.media_ready === false
        ? 'Přání ještě není připravené.'
        : info
          ? 'Pusť si vzkaz se svou melodií.'
          : '';
  return (
    <ScreenContainer>
      <Text style={styles.title}>Někdo na tebe myslí</Text>
      <View style={styles.panel}>
        {!!status && <Text style={styles.label}>{status}</Text>}
        {!!info?.expires_at && !info.locked && (
          <Text style={styles.label}>
            Dostupné do {new Date(info.expires_at).toLocaleString('cs-CZ')}
          </Text>
        )}
        {!!(error || audio.problem) && <Text style={styles.label}>{error || audio.problem}</Text>}
        {(busy || audio.loading) && <ActivityIndicator color={colors.accent} />}
        {!blocked || audio.active ? (
          <PrimaryButton
            title={audio.active ? 'Zastavit' : 'Přehrát přání'}
            onPress={play}
            disabled={busy}
          />
        ) : null}
        {!audio.active && valid && (
          <PrimaryButton title="Obnovit stav" onPress={refresh} disabled={busy} mode="ghost" />
        )}
      </View>
    </ScreenContainer>
  );
}
const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '800', color: colors.text },
  panel: { gap: 14, borderRadius: 18, padding: 18, backgroundColor: colors.panel },
  label: { color: colors.textMuted, fontSize: 15, lineHeight: 22 },
});
