import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from './src/store';
import { C, G } from './src/theme';
import { Icon } from './src/ui';
import { LogSheet } from './src/sheets';
import { DayScreen } from './src/screens/DayScreen';
import { TotalsScreen } from './src/screens/TotalsScreen';
import { AcademicsScreen } from './src/screens/AcademicsScreen';
import { ManageScreen } from './src/screens/ManageScreen';
import type { ID } from './src/logic';

type Tab = 'day' | 'totals' | 'academics' | 'manage';
type Initial = { targetId: ID; date: string; start: number; end: number } | null;

function Main() {
  const { today } = useStore();
  const [tab, setTab] = useState<Tab>('day');
  const [day, setDay] = useState(today);
  const [log, setLog] = useState<{ open: boolean; initial: Initial }>({ open: false, initial: null });
  const insets = useSafeAreaInsets();

  // Widgets open tempo://day or tempo://totals
  useEffect(() => {
    const open = (url?: string | null) => {
      if (!url) return;
      if (url.includes('totals')) setTab('totals');
      else if (url.includes('day')) { setDay(today); setTab('day'); }
    };
    Linking.getInitialURL().then(open).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    return () => sub.remove();
  }, [today]);

  // If the Day tab was showing today and midnight passes, move it to the new today.
  const prevToday = useRef(today);
  useEffect(() => {
    setDay((d) => (d === prevToday.current ? today : d));
    prevToday.current = today;
  }, [today]);

  const TabBtn = ({ t, icon }: { t: Tab; icon: string }) => {
    const active = tab === t;
    return (
      <Pressable onPress={() => setTab(t)} hitSlop={4}
        style={[styles.tab, active ? { backgroundColor: C.text } : { backgroundColor: '#121214', borderWidth: 1, borderColor: C.border }]}>
        <Icon name={icon} size={23} color={active ? C.onAccent : C.muted} />
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <View style={{ flex: 1 }}>
        {tab === 'day' && <DayScreen day={day} setDay={setDay} onLogPlanned={(initial) => setLog({ open: true, initial })} />}
        {tab === 'totals' && <TotalsScreen onOpenDay={(d) => { setDay(d); setTab('day'); }} />}
        {tab === 'academics' && <AcademicsScreen />}
        {tab === 'manage' && <ManageScreen />}
      </View>

      <LinearGradient colors={['transparent', 'rgba(0,0,0,0.92)', '#000']} locations={[0, 0.45, 1]} pointerEvents="box-none"
        style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TabBtn t="day" icon="home-variant-outline" />
        <TabBtn t="totals" icon="chart-box-outline" />
        <Pressable onPress={() => setLog({ open: true, initial: null })} style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.93 : 1 }] })}>
          <LinearGradient colors={G.accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logBtn}>
            <Icon name="plus" size={32} color={C.onAccent} />
          </LinearGradient>
        </Pressable>
        <TabBtn t="academics" icon="school-outline" />
        <TabBtn t="manage" icon="cog-outline" />
      </LinearGradient>

      <LogSheet visible={log.open} initial={log.initial} onClose={() => setLog({ open: false, initial: null })} />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Main />
      </StoreProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-evenly', paddingTop: 28, paddingHorizontal: 10,
  },
  tab: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  logBtn: {
    width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center',
  },
});
