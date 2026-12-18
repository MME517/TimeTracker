import { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api, errMsg } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { usePrefs } from '../../context/PrefsContext';
import { ensurePermission } from '../../lib/notifications';
import { Avatar, Badge, Button, Card, Screen } from '../../components/ui';

export default function ProfileScreen() {
  const { user, logout, refreshUser } = useAuth();
  const { colors, scheme, toggleTheme, reminders, setReminders } = usePrefs();
  const [uploading, setUploading] = useState(false);

  async function pickAvatar() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.4, base64: true,
    });
    if (res.canceled || !res.assets[0]?.base64) return;
    const asset = res.assets[0];
    setUploading(true);
    try {
      await api.post('/auth/me/avatar', {
        image_base64: asset.base64,
        content_type: asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg',
      });
      await refreshUser();
    } catch (e) { Alert.alert('Upload failed', errMsg(e)); }
    finally { setUploading(false); }
  }

  async function toggleReminders(v: boolean) {
    if (v && !(await ensurePermission())) {
      Alert.alert('Notifications are off', 'Enable notifications for this app in your phone settings to get reminders.');
      return;
    }
    setReminders(v);
  }

  function confirmLogout() {
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void logout() },
    ]);
  }

  if (!user) return null;
  const row = { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingVertical: 6 };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800' }}>Profile</Text>

        <Card style={{ alignItems: 'center', gap: 8 }}>
          <Pressable onPress={pickAvatar} disabled={uploading}>
            <Avatar uri={user.avatar_url} name={user.name} size={96} />
          </Pressable>
          <Pressable onPress={pickAvatar} disabled={uploading}>
            <Text style={{ color: colors.primary, fontWeight: '600' }}>{uploading ? 'Uploading…' : 'Change photo'}</Text>
          </Pressable>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>{user.name}</Text>
          <Text style={{ color: colors.muted }}>{user.email}</Text>
          <Badge text={user.role} tone="primary" />
        </Card>

        <Card>
          <View style={row}>
            <Text style={{ color: colors.muted }}>Weekly target</Text>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{user.weekly_target_hours} h</Text>
          </View>
        </Card>

        <Card>
          <View style={row}>
            <Text style={{ color: colors.text, fontWeight: '600' }}>Dark mode</Text>
            <Switch value={scheme === 'dark'} onValueChange={toggleTheme} trackColor={{ true: colors.primary }} />
          </View>
          <View style={row}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>Shift & break reminders</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>15 min before a shift, and when a break is due</Text>
            </View>
            <Switch value={reminders} onValueChange={toggleReminders} trackColor={{ true: colors.primary }} />
          </View>
        </Card>

        <Button variant="danger" title="Sign out" onPress={confirmLogout} />
      </ScrollView>
    </Screen>
  );
}