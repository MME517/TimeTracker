import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../../context/PrefsContext';
import { api, errMsg } from '../../lib/api';
import { AuthShell, Button, TextField } from '../../components/ui';

export default function Forgot() {
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    setBusy(true);
    setError('');
    try {
      const r = await api.post<{ message: string }>('/auth/forgot-password', { email: email.trim().toLowerCase() });
      setMessage(r.message);
    } catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title="Reset password" subtitle="We will email you a link to set a new password">
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" placeholder="you@company.com" />
      {error ? (
        <View style={{ backgroundColor: colors.dangerSoft, padding: 12, borderRadius: 12 }}>
          <Text style={{ color: colors.danger }}>{error}</Text>
        </View>
      ) : null}
      {message ? (
        <View style={{ backgroundColor: colors.successSoft, padding: 12, borderRadius: 12 }}>
          <Text style={{ color: colors.success }}>{message}</Text>
        </View>
      ) : null}
      <Button title="Send reset link" onPress={submit} loading={busy} />
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: colors.primary, textAlign: 'center', fontWeight: '600' }}>Back to sign in</Text>
      </Pressable>
    </AuthShell>
  );
}