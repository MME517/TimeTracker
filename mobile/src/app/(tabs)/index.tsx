import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api, errMsg } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { useNow } from '../../lib/hooks';
import { fmtClock, fmtDayLong, fmtDuration, fmtTime } from '../../lib/format';
import { syncBreakReminder } from '../../lib/notifications';
import { Badge, Button, Card, ErrorState, Screen, Skeleton } from '../../components/ui';
import type { BreakRule, Entry, ShiftLite } from '../../types';

interface Current { entry: Entry | null; server_time: string }

/** Where the person stands against the break rules, from the time worked so far */
function ruleStatus(grossMin: number, breakMin: number, rules: BreakRule[]) {
  const applicable = rules.filter((r) => grossMin >= r.min_work_minutes)
    .sort((a, b) => b.min_work_minutes - a.min_work_minutes)[0];
  if (applicable) {
    const missing = applicable.required_break_minutes - breakMin;
    return missing > 0 ? { kind: 'warning' as const, rule: applicable, missing } : { kind: 'met' as const, rule: applicable, missing: 0 };
  }
  return { kind: 'upcoming' as const, rule: rules[0], missing: 0 };
}

export default function ClockScreen() {
  const { colors } = usePrefs();
  const { user } = useAuth();
  const { reminders } = usePrefs();

  const [entry, setEntry] = useState<Entry | null>(null);
  const [shift, setShift] = useState<ShiftLite | null>(null);
  const [rules, setRules] = useState<BreakRule[]>([]);
  const [offset, setOffset] = useState(0); // server time minus phone time
  const [phase, setPhase] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const loadedOnce = useRef(false);

  const now = useNow(1000) + offset;

  const load = useCallback(async () => {
    try {
      const [cur, today, r] = await Promise.all([
        api.get<Current>('/time-entries/current'),
        api.get<{ shift: ShiftLite | null }>('/shifts/today'),
        api.get<BreakRule[]>('/break-rules'),
      ]);
      setEntry(cur.entry);
      setShift(today.shift);
      setRules(r);
      setOffset(new Date(cur.server_time).getTime() - Date.now());
      setPhase('ready');
      loadedOnce.current = true;
    } catch (e) {
      if (loadedOnce.current) Alert.alert('Could not refresh', errMsg(e));
      else { setError(errMsg(e)); setPhase('error'); }
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  useEffect(() => { void syncBreakReminder(entry, rules, reminders); }, [entry, rules, reminders]);

  async function onRefresh() { setRefreshing(true); await load(); setRefreshing(false); }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try { await fn(); await load(); }
    catch (e) { Alert.alert('Action failed', errMsg(e)); }
    finally { setBusy(false); }
  }

  const clockIn = () => run(async () => { await api.post('/time-entries/clock-in'); });
  const startBreak = () => run(async () => { if (entry) await api.post(`/time-entries/${entry.id}/breaks`); });
  const endBreak = (id: string) => run(async () => { await api.patch(`/breaks/${id}/end`); });

  function confirmClockOut() {
    Alert.alert('Clock out?', 'This ends your time entry.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clock out', style: 'destructive',
        onPress: () => void run(async () => {
          const done = await api.post<Entry>('/time-entries/clock-out');
          const c = done.calc;
          if (c) {
            Alert.alert('Entry saved', [
              `Worked: ${fmtDuration(c.netMinutes)}`,
              `Break: ${fmtDuration(c.breakMinutes)}`,
              c.breakDeficit > 0 ? `Break rule shortfall deducted: ${c.breakDeficit} min` : null,
              c.overtimeMinutes > 0 ? `Overtime: ${fmtDuration(c.overtimeMinutes)}` : null,
            ].filter(Boolean).join('\n'));
          }
        }),
      },
    ]);
  }

  // ----- derived values -----
  const clockInMs = entry ? new Date(entry.clock_in).getTime() : 0;
  const grossMs = entry ? Math.max(0, now - clockInMs) : 0;
  const breakMs = entry
    ? entry.breaks.reduce((s, b) => s + ((b.end_at ? new Date(b.end_at).getTime() : now) - new Date(b.start_at).getTime()), 0)
    : 0;
  const workedMs = Math.max(0, grossMs - breakMs);
  const openBreak = entry?.breaks.find((b) => !b.end_at) ?? null;
  const openBreakMs = openBreak ? Math.max(0, now - new Date(openBreak.start_at).getTime()) : 0;
  const plan = entry?.shift ?? shift;
  const plannedMin = plan ? Math.round((new Date(plan.planned_end).getTime() - new Date(plan.planned_start).getTime()) / 60000) : 0;
  const rs = rules.length ? ruleStatus(Math.floor(grossMs / 60000), Math.floor(breakMs / 60000), entry ? rules : []) : null;

  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';
  const label = { color: colors.muted, fontSize: 11, fontWeight: '700' as const, letterSpacing: 0.8 };
  const value = { color: colors.text, fontSize: 15, fontWeight: '600' as const };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}>
        <View>
          <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>{greeting}, {user?.name.split(' ')[0]}</Text>
          <Text style={{ color: colors.muted, marginTop: 2 }}>{fmtDayLong(new Date())}</Text>
        </View>

        {phase === 'loading' && (
          <View style={{ gap: 16 }}>
            <Skeleton height={330} radius={16} />
            <Skeleton height={120} radius={16} />
            <Skeleton height={90} radius={16} />
          </View>
        )}

        {phase === 'error' && <ErrorState message={error} onRetry={() => { setPhase('loading'); void load(); }} />}

        {phase === 'ready' && (
          <>
            {/* Clock card */}
            <Card style={{ alignItems: 'center', gap: 14, paddingVertical: 24 }}>
              <Badge text={!entry ? 'Clocked out' : openBreak ? 'On break' : 'Working'}
                tone={!entry ? 'neutral' : openBreak ? 'warning' : 'success'} />
              <Text style={{ color: entry ? colors.text : colors.muted, fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                {fmtClock(workedMs)}
              </Text>
              <Pressable onPress={entry ? confirmClockOut : clockIn} disabled={busy}
                style={({ pressed }) => ({
                  width: 180, height: 180, borderRadius: 90, alignItems: 'center', justifyContent: 'center', gap: 6,
                  backgroundColor: entry ? colors.danger : colors.primary, opacity: busy ? 0.6 : pressed ? 0.85 : 1, elevation: 6,
                })}>
                <Ionicons name="power" size={40} color="#fff" />
                <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{entry ? 'Clock out' : 'Clock in'}</Text>
              </Pressable>

              {entry && (
                <View style={{ width: '100%', gap: 10 }}>
                  {openBreak && (
                    <View style={{ backgroundColor: colors.warningSoft, borderRadius: 12, padding: 12, alignItems: 'center' }}>
                      <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '700' }}>BREAK RUNNING</Text>
                      <Text style={{ color: colors.warning, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                        {fmtClock(openBreakMs)}
                      </Text>
                    </View>
                  )}
                  <Button variant="ghost" loading={busy} title={openBreak ? 'End break' : 'Start break'}
                    onPress={() => (openBreak ? endBreak(openBreak.id) : startBreak())} />
                </View>
              )}
            </Card>

            {/* Planned vs actual */}
            <Card>
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={label}>PLANNED</Text>
                  {plan ? (
                    <>
                      <Text style={value}>{fmtTime(plan.planned_start)} – {fmtTime(plan.planned_end)}</Text>
                      <Text style={{ color: colors.muted }}>{fmtDuration(plannedMin)}</Text>
                      <Text style={{ color: colors.muted }}>{plan.location}</Text>
                    </>
                  ) : (
                    <Text style={{ color: colors.muted }}>No shift planned for today. You can still clock in.</Text>
                  )}
                </View>
                <View style={{ width: 1, backgroundColor: colors.border }} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={label}>ACTUAL</Text>
                  {entry ? (
                    <>
                      <Text style={value}>In at {fmtTime(entry.clock_in)}</Text>
                      <Text style={{ color: colors.muted }}>Worked {fmtDuration(Math.floor(workedMs / 60000))}</Text>
                      <Text style={{ color: colors.muted }}>Break {fmtDuration(Math.floor(breakMs / 60000))}</Text>
                      {entry.is_late && <Badge text="Late arrival" tone="danger" />}
                    </>
                  ) : (
                    <Text style={{ color: colors.muted }}>Not clocked in yet.</Text>
                  )}
                </View>
              </View>
            </Card>

            {/* Break rules */}
            {rs && rs.rule && (
              <Card style={{
                backgroundColor: rs.kind === 'warning' ? colors.warningSoft : rs.kind === 'met' ? colors.successSoft : colors.card,
                borderColor: rs.kind === 'warning' ? colors.warning : rs.kind === 'met' ? colors.success : colors.border,
              }}>
                <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                  <Ionicons size={22}
                    name={rs.kind === 'warning' ? 'warning' : rs.kind === 'met' ? 'checkmark-circle' : 'information-circle-outline'}
                    color={rs.kind === 'warning' ? colors.warning : rs.kind === 'met' ? colors.success : colors.muted} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>Break rule</Text>
                    <Text style={{ color: colors.text }}>
                      {rs.rule.required_break_minutes} min break required after {fmtDuration(rs.rule.min_work_minutes)} of work.
                    </Text>
                    {rs.kind === 'warning' && (
                      <Text style={{ color: colors.warning, fontWeight: '600' }}>
                        You still owe {rs.missing} min of break. The shortfall is deducted when you clock out.
                      </Text>
                    )}
                    {rs.kind === 'met' && <Text style={{ color: colors.success, fontWeight: '600' }}>Requirement met.</Text>}
                  </View>
                </View>
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}