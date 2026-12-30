import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { title, dateOf, names } from '@/services/calendar';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import ScreenContainer from '@/components/ScreenContainer';
import PrimaryButton from '@/components/PrimaryButton';
import { colors } from '@/theme/colors';
import { usePlayer } from '@/services/usePlayer';

const samples = [
  { title: 'Všechno nejlepší, mami!', file: 'sample_mama_CZ', label: 'Česky' },
  { title: 'Happy birthday, Mom!', file: 'sample_mama_EN', label: 'Anglicky' },
];
const steps = [
  'Nahraj vzkaz nebo vyber hlasovku.',
  'Poslechni si melodie a vyber tu pravou.',
  'Pošli přání jako odkaz.',
];
const bars = [
  5, 10, 16, 8, 13, 22, 32, 17, 9, 24, 16, 8, 12, 22, 30, 21, 30, 41, 21, 9, 16, 28, 33, 19, 10, 17,
  23, 11, 6, 12, 22, 14, 9, 16, 8, 4,
];

export default function HomeScreen() {
  const router = useRouter();
  const audio = usePlayer();
  const [day, setDay] = useState(() => dateOf(new Date()));
  useFocusEffect(
    useCallback(() => {
      const tick = () => setDay(dateOf(new Date()));
      tick();
      const timer = setInterval(tick, 60000);
      return () => clearInterval(timer);
    }, []),
  );
  const top = useSafeAreaInsets().top;
  return (
    <ScreenContainer>
      <StatusBar style="light" />
      <View style={[s.row, { marginTop: top }]}>
        <Image
          style={{ width: 155, height: 40 }}
          resizeMode="contain"
          source={require('../../logo.png')}
        />
        <Pressable onPress={() => router.push('/pricing')} accessibilityRole="button" hitSlop={8}>
          <Text style={s.price}>Ceník ›</Text>
        </Pressable>
      </View>
      <LinearGradient
        colors={['#421960', '#271245', '#180d32']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.hero}
      >
        <Text style={s.eye}>HUDEBNÍ PŘÁNÍ</Text>
        <Text style={s.title}>Přání, které{'\n'}má tvůj hlas.</Text>
        <Text style={s.copy}>Přidej ke svým slovům hudbu a pošli je někomu, na kom ti záleží.</Text>
        <PrimaryButton title="Vytvořit přání zdarma" onPress={() => router.push('/create')} />
        <Text style={s.meta}>0 Kč · 24 hodin poslechu</Text>
      </LinearGradient>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/calendar')}
        style={[s.sample, s.row, { gap: 10 }]}
      >
        <View
          style={{
            alignItems: 'center',
            borderRadius: 13,
            backgroundColor: colors.panelAlt,
            padding: 8,
            minWidth: 48,
          }}
        >
          <Text style={{ color: '#ffadd6', fontWeight: '800', fontSize: 19 }}>{day.d}.</Text>
          <Text style={s.small}>
            {
              ['led', 'úno', 'bře', 'dub', 'kvě', 'čvn', 'čvc', 'srp', 'zář', 'říj', 'lis', 'pro'][
                day.m - 1
              ]
            }
          </Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={s.small}>{names(day).length ? 'Dnes slaví svátek' : 'Dnes'}</Text>
          <Text style={s.track}>{title(day)}</Text>
        </View>
        <Text style={[s.price, { padding: 0 }]}>Kalendář ›</Text>
      </Pressable>
      <Text style={s.heading}>Jak to funguje</Text>
      {steps.map((label, i) => (
        <View key={label} style={s.line}>
          <Text style={s.num}>{i + 1}</Text>
          <Text style={[s.copy, { flex: 1 }]}>{label}</Text>
        </View>
      ))}
      <Text style={s.heading}>Poslechni si ukázku</Text>
      {samples.map(({ title, file, label }) => {
        const active = audio.active === file;
        return (
          <Pressable
            key={file}
            accessibilityRole="button"
            accessibilityLabel={(active ? 'Zastavit ' : 'Přehrát ') + title}
            onPress={() => audio.toggle(file, 'https://melody4u.com/assets/' + file + '.mp3')}
            style={[s.sample, active && { borderColor: colors.accent }]}
          >
            <View style={s.line}>
              <View style={s.play}>
                {active && audio.loading ? (
                  <ActivityIndicator color={colors.bg} />
                ) : (
                  <Text style={{ color: colors.bg, fontSize: 18 }}>{active ? '■' : '▶︎'}</Text>
                )}
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={s.track}>{title}</Text>
                <Text style={s.small}>{label} · 2:19</Text>
              </View>
            </View>
            <View style={s.wave}>
              {bars.map((height, i) => (
                <View
                  key={i}
                  style={{
                    flex: 1,
                    borderRadius: 5,
                    height: height * 0.7,
                    backgroundColor:
                      active && i / bars.length < audio.position ? '#ff88bd' : '#9464be',
                  }}
                />
              ))}
            </View>
          </Pressable>
        );
      })}
      {!!audio.problem && <Text style={s.copy}>{audio.problem}</Text>}
      <Text style={s.heading}>Proč Melody4U</Text>
      <Text style={s.copy}>
        Stačí jeden odkaz. Příjemce si přání pustí v prohlížeči bez instalace. Odkaz pošli jen
        lidem, kterým chceš dát přístup.
      </Text>
      <PrimaryButton title="Ceny a možnosti" mode="ghost" onPress={() => router.push('/pricing')} />
      <View style={s.row}>
        {[
          ['Podmínky', 'terms'],
          ['Ochrana dat', 'privacy'],
        ].map(([label, path]) => (
          <Text
            key={path}
            accessibilityRole="link"
            style={s.price}
            onPress={() => Linking.openURL('https://melody4u.com/#/' + path)}
          >
            {label}
          </Text>
        ))}
      </View>
    </ScreenContainer>
  );
}
const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  hero: { padding: 22, borderRadius: 26, gap: 14, borderWidth: 1, borderColor: '#63387f' },
  title: {
    fontSize: 35,
    letterSpacing: -1.1,
    color: colors.text,
    fontWeight: '800',
    lineHeight: 40,
  },
  eye: { color: '#ffadd6', fontWeight: '800', letterSpacing: 2, fontSize: 12 },
  meta: { color: colors.textMuted, textAlign: 'center', fontSize: 13 },
  price: { color: '#e4b7ff', fontWeight: '600', padding: 10 },
  heading: { fontSize: 21, color: colors.text, fontWeight: '700', marginTop: 6 },
  num: {
    backgroundColor: colors.panelAlt,
    color: '#efbfff',
    fontWeight: '700',
    textAlign: 'center',
    height: 28,
    width: 28,
    lineHeight: 28,
    borderRadius: 14,
    overflow: 'hidden',
  },
  copy: { fontSize: 15, color: '#e2d5ee', lineHeight: 22 },
  sample: {
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.panel,
  },
  play: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#edacff',
  },
  track: { fontSize: 16, fontWeight: '700', color: colors.text },
  small: { fontSize: 13, color: colors.textMuted },
  wave: { flexDirection: 'row', alignItems: 'center', height: 30, gap: 4 },
});
