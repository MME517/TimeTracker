import { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { usePrefs } from '../../context/PrefsContext';
import { initNotifications, refreshShiftReminders } from '../../lib/notifications';
import type { IconName } from '../../components/ui';
import { BottomTabNavigationOptions } from 'expo-router/build/react-navigation/bottom-tabs/index.js';

const icon = (on: IconName, off: IconName) => {
  const tabBarIcon: NonNullable<BottomTabNavigationOptions['tabBarIcon']> =
    ({ focused, color, size }) => (
      <Ionicons
        name={focused ? on : off}
        size={size}
        color={typeof color === 'string' ? color : '#808080'}
/>
    );

  return { tabBarIcon };
};

export default function TabsLayout() {
  const { colors, reminders } = usePrefs();

  // Create the Android channel, then (re)schedule shift reminders whenever the preference changes
  useEffect(() => {
    initNotifications().catch(() => {}).then(() => refreshShiftReminders(reminders));
  }, [reminders]);

  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      tabBarLabelStyle: { fontWeight: '600' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Clock', ...icon('time', 'time-outline') }} />
      <Tabs.Screen name="shifts" options={{ title: 'Shifts', ...icon('calendar', 'calendar-outline') }} />
      <Tabs.Screen name="history" options={{ title: 'History', ...icon('list', 'list-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', ...icon('person', 'person-outline') }} />
    </Tabs>
  );
}