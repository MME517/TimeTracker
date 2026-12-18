import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, RefreshControl, SectionList, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, errMsg } from '../../lib/api';
import { usePrefs } from '../../context/PrefsContext';
import { addDays, dayKey, fmtDuration, fmtTime, relativeDay, startOfDay } from '../../lib/format';
import { refreshShiftReminders } from '../../lib/notifications';
import { Badge, Card, EmptyState, ErrorState, Screen, Skeleton } from '../../components/ui';
import type { Shift } from '../../types';

export default function ShiftsScreen() {
  const { colors, reminders } = usePrefs();
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const loadedOnce = useRef(false);

  const load = useCallback(async () => {
    try {
      const from = startOfDay(new Date());
      const to = addDays(from, 30);
      const rows = await api.get<Shift[]>(
        `/shifts/my?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`);
      setShifts(rows);
      setPhase('ready');
      loadedOnce.current = true;
    } catch (e) {
      if (loadedOnce.current) Alert.alert('Could not refresh', errMsg(e));
      else { setError(errMsg(e)); setPhase('error'); }
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function onRefresh() {
    setRefreshing(true);
    await load();
    await refreshShiftReminders(reminders); // the plan may have changed: re-sync reminders
    setRefreshing(false);
  }

  const sections = useMemo(() => {
    const map = new Map<string, { title: string; data: Shift[] }>();
    for (const s of shifts) {
      const d = startOfDay(new Date(s.planned_start));
      const key = dayKey(d);
      if (!map.has(key)) map.set(key, { title: relativeDay(d), data: [] });
      map.get(key)!.data.push(s);
    }
    return [...map.values()];
  }, [shifts]);

  return (
    <Screen>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>Upcoming shifts</Text>
        <Text style={{ color: colors.muted, marginTop: 2 }}>Next 30 days</Text>
      </View>

      {phase === 'loading' && (
        <View style={{ padding: 16, gap: 12 }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={84} radius={16} />)}
        </View>
      )}
      {phase === 'error' && <ErrorState message={error} onRetry={() => { setPhase('loading'); void load(); }} />}

      {phase === 'ready' && (
        <SectionList
          sections={sections}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          stickySectionHeadersEnabled={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={<EmptyState icon="calendar-outline" title="No upcoming shifts" text="Your manager has not planned any shifts for you yet. Pull down to refresh." />}
          renderSectionHeader={({ section }) => (
            <Text style={{ color: section.title === 'Today' ? colors.primary : colors.muted, fontWeight: '700', marginTop: 10, marginBottom: 4 }}>
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => {
            const min = Math.round((new Date(item.planned_end).getTime() - new Date(item.planned_start).getTime()) / 60000);
            return (
              <Card style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                    {fmtTime(item.planned_start)} – {fmtTime(item.planned_end)}
                  </Text>
                  <Badge text={fmtDuration(min)} tone="primary" />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="location-outline" size={16} color={colors.muted} />
                  <Text style={{ color: colors.muted }}>{item.location}</Text>
                </View>
              </Card>
            );
          }}
        />
      )}
    </Screen>
  );
}