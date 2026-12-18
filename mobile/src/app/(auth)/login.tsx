import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/PrefsContext';
import { errMsg } from '../../lib/api';
import { AuthShell, Button, TextField } from '../../components/ui';

export default function Login() {
  const { login, expired } = useAuth();
  const { colors } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    setBusy(true);
    setError('');
    try { await login(email.trim().toLowerCase(), password); }
    catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to clock in and track your hours">
      {expired && !error && (
        <View style={{ backgroundColor: colors.warningSoft, padding: 12, borderRadius: 12 }}>
          <Text style={{ color: colors.warning }}>Your session expired. Please sign in again.</Text>
        </View>
      )}
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" autoComplete="email" placeholder="you@company.com" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry
        autoCapitalize="none" placeholder="••••••••" />
      {error ? (
        <View style={{ backgroundColor: colors.dangerSoft, padding: 12, borderRadius: 12 }}>
          <Text style={{ color: colors.danger }}>{error}</Text>
        </View>
      ) : null}
      <Button title="Sign in" onPress={submit} loading={busy} />
      <Pressable onPress={() => router.push('/forgot')}>
        <Text style={{ color: colors.primary, textAlign: 'center', fontWeight: '600' }}>Forgot password?</Text>
      </Pressable>
      <Pressable onPress={() => router.push('/register')}>
        <Text style={{ color: colors.muted, textAlign: 'center' }}>
          No account? <Text style={{ color: colors.primary, fontWeight: '700' }}>Create one</Text>
        </Text>
      </Pressable>
    </AuthShell>
  );
}