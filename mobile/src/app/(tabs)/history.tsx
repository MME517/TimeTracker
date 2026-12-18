import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, SectionList, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api, errMsg } from '../../lib/api';
import { usePrefs } from '../../context/PrefsContext';
import { addDays, dayKey, fmtDuration, fmtShortDate, fmtTime, relativeDay, startOfDay, startOfWeek } from '../../lib/format';
import { Badge, Card, EmptyState, ErrorState, Screen, SegmentedControl, Skeleton, StatusBadge } from '../../components/ui';
import type { Entry, Paged } from '../../types';

const PAGE = 30;
type Mode = 'day' | 'week';
interface Section { key: string; title: string; subtitle: string; data: Entry[] }

function buildSections(items: Entry[], mode: Mode): Section[] {
  const map = new Map<string, Section & { net: number; ot: number }>();
  for (const e of items) { // already newest-first, and Map keeps insertion order
    const d = new Date(e.clock_in);
    const start = mode === 'day' ? startOfDay(d) : startOfWeek(d);
    const key = dayKey(start);
    let s = map.get(key);
    if (!s) {
      const title = mode === 'day' ? relativeDay(start) : `Week of ${fmtShortDate(start)} – ${fmtShortDate(addDays(start, 6))}`;
      s = { key, title, subtitle: '', data: [], net: 0, ot: 0 };
      map.set(key, s);
    }
    s.data.push(e);
    if (e.calc) { s.net += e.calc.netMinutes; s.ot += e.calc.overtimeMinutes; }
  }
  return [...map.values()].map((s) => ({
    key: s.key, title: s.title, data: s.data,
    subtitle: `${fmtDuration(s.net)}${s.ot ? ` · OT ${fmtDuration(s.ot)}` : ''}`,
  }));
}

function EntryCard({ e, showDate }: { e: Entry; showDate: boolean }) {
  const { colors } = usePrefs();
  const c = e.calc;
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          {showDate && <Text style={{ color: colors.muted, fontSize: 12 }}>{fmtShortDate(new Date(e.clock_in))}</Text>}
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '800' }}>
            {fmtTime(e.clock_in)} – {e.clock_out ? fmtTime(e.clock_out) : 'now'}
          </Text>
        </View>
        <StatusBadge status={e.clock_out ? e.status : 'running'} />
      </View>
      {c && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Badge text={`Worked ${fmtDuration(c.netMinutes)}`} />
          <Badge text={`Break ${fmtDuration(c.breakMinutes)}`} />
          {c.overtimeMinutes > 0 && <Badge text={`Overtime +${fmtDuration(c.overtimeMinutes)}`} tone="primary" />}
          {c.breakDeficit > 0 && <Badge text={`−${c.breakDeficit}m break rule`} tone="warning" />}
          {e.is_late && <Badge text="Late" tone="danger" />}
        </View>
      )}
      {!c && e.is_late && <Badge text="Late" tone="danger" />}
      {e.status === 'corrected' && e.correction_note ? (
        <Text style={{ color: colors.muted, fontSize: 12, fontStyle: 'italic' }}>Corrected: {e.correction_note}</Text>
      ) : null}
    </Card>
  );
}

export default function HistoryScreen() {
  const { colors } = usePrefs();
  const [mode, setMode] = useState<Mode>('day');
  const [items, setItems] = useState<Entry[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const busy = useRef(false);
  const loadedOnce = useRef(false);

  const fetchPage = (p: number) => api.get<Paged<Entry>>(`/time-entries/my?page=${p}&page_size=${PAGE}`);

  const loadFirst = useCallback(async () => {
    try {
      const r = await fetchPage(1);
      setItems(r.data); setPage(1); setTotal(r.total);
      setPhase('ready');
      loadedOnce.current = true;
    } catch (e) {
      if (loadedOnce.current) Alert.alert('Could not refresh', errMsg(e));
      else { setError(errMsg(e)); setPhase('error'); }
    }
  }, []);

  useFocusEffect(useCallback(() => { void loadFirst(); }, [loadFirst]));

  async function onRefresh() { setRefreshing(true); await loadFirst(); setRefreshing(false); }

  async function loadMore() {
    if (busy.current || phase !== 'ready' || items.length >= total) return;
    busy.current = true;
    setLoadingMore(true);
    try {
      const r = await fetchPage(page + 1);
      setItems((prev) => { // de-duplicate in case new entries shifted the pages
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...r.data.filter((x) => !seen.has(x.id))];
      });
      setPage(page + 1);
      setTotal(r.total);
    } catch (e) { Alert.alert('Could not load more', errMsg(e)); }
    finally { busy.current = false; setLoadingMore(false); }
  }

  const sections = useMemo(() => buildSections(items, mode), [items, mode]);

  return (
    <Screen>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 12 }}>
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>History</Text>
        <SegmentedControl<Mode> value={mode} onChange={setMode}
          options={[{ key: 'day', label: 'By day' }, { key: 'week', label: 'By week' }]} />
      </View>

      {phase === 'loading' && (
        <View style={{ padding: 16, gap: 12 }}>
          {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} height={92} radius={16} />)}
        </View>
      )}
      {phase === 'error' && <ErrorState message={error} onRetry={() => { setPhase('loading'); void loadFirst(); }} />}

      {phase === 'ready' && (
        <SectionList
          sections={sections}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          stickySectionHeadersEnabled={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          ListEmptyComponent={<EmptyState icon="time-outline" title="No entries yet" text="Your clocked time will show up here after your first shift." />}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} style={{ padding: 16 }} /> : undefined}
          renderSectionHeader={({ section }) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{section.title}</Text>
              <Text style={{ color: colors.muted, fontWeight: '600' }}>{section.subtitle}</Text>
            </View>
          )}
          renderItem={({ item }) => <EntryCard e={item} showDate={mode === 'week'} />}
        />
      )}
    </Screen>
  );
}