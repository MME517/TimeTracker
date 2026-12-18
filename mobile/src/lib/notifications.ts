import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';
import { fmtTime } from './format';
import type { BreakRule, Entry, Shift } from '../types';

const CHANNEL = 'reminders';
const BREAK_ID = 'break-due';
const SHIFT_PREFIX = 'shift-';
const SHIFT_LEAD_MIN = 15;  // remind 15 min before a shift starts
const BREAK_LEAD_MIN = 30;  // remind 30 min before the break rule kicks in

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true,
  }),
});

export async function initNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Shift & break reminders', importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function ensurePermission(): Promise<boolean> {
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch { return false; }
}

const dateTrigger = (date: Date) =>
  ({ type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL }) as const;

async function cancelByPrefix(prefix: string) {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(all.filter((n) => n.identifier.startsWith(prefix))
    .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
}

export const cancelAllReminders = () => Notifications.cancelAllScheduledNotificationsAsync();

/** One reminder per upcoming shift (next 7 days). Re-run whenever the plan may have changed. */
export async function refreshShiftReminders(enabled: boolean) {
  try {
    await cancelByPrefix(SHIFT_PREFIX);
    if (!enabled || !(await ensurePermission())) return;
    const from = new Date();
    const to = new Date(from.getTime() + 7 * 86400e3);
    const shifts = await api.get<Shift[]>(
      `/shifts/my?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`);
    for (const s of shifts) {
      const when = new Date(new Date(s.planned_start).getTime() - SHIFT_LEAD_MIN * 60_000);
      if (when.getTime() <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        identifier: SHIFT_PREFIX + s.id,
        content: { title: 'Shift starts soon', body: `${fmtTime(s.planned_start)} at ${s.location}. Don't forget to clock in.` },
        trigger: dateTrigger(when),
      });
    }
  } catch { /* reminders are best-effort and must never break the app */ }
}

/** A "break is due" reminder while clocked in and the required break has not been taken yet. */
export async function syncBreakReminder(entry: Entry | null, rules: BreakRule[], enabled: boolean) {
  try {
    await Notifications.cancelScheduledNotificationAsync(BREAK_ID);
    if (!enabled || !entry || entry.clock_out || rules.length === 0) return;
    if (entry.breaks.some((b) => !b.end_at)) return; // already on a break
    const rule = rules[0]; // rules come sorted by min_work_minutes
    const takenMin = entry.breaks.reduce((s, b) =>
      s + (b.end_at ? (new Date(b.end_at).getTime() - new Date(b.start_at).getTime()) / 60_000 : 0), 0);
    if (takenMin >= rule.required_break_minutes) return;
    const dueAt = new Date(entry.clock_in).getTime() + (rule.min_work_minutes - BREAK_LEAD_MIN) * 60_000;
    if (dueAt <= Date.now() + 5_000) return;
    await Notifications.scheduleNotificationAsync({
      identifier: BREAK_ID,
      content: { title: 'Break due soon', body: `Please take your ${rule.required_break_minutes} min break.` },
      trigger: dateTrigger(new Date(dueAt)),
    });
  } catch { /* best-effort */ }
}