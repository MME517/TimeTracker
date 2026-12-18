import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/PrefsContext';
import { errMsg } from '../../lib/api';
import { AuthShell, Button, TextField } from '../../components/ui';

export default function Register() {
  const { register } = useAuth();
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (name.trim().length < 2) { setError('Enter your full name.'); return; }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true);
    setError('');
    try { await register(name.trim(), email.trim().toLowerCase(), password); }
    catch (e) { setError(errMsg(e)); }
    finally { setBusy(false); }
  }

  return (
    <AuthShell title="Create account" subtitle="Join your team's time clock">
      <TextField label="Full name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="Your name" />
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none"
        keyboardType="email-address" autoComplete="email" placeholder="you@company.com" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry
        autoCapitalize="none" placeholder="At least 8 characters" />
      {error ? (
        <View style={{ backgroundColor: colors.dangerSoft, padding: 12, borderRadius: 12 }}>
          <Text style={{ color: colors.danger }}>{error}</Text>
        </View>
      ) : null}
      <Button title="Create account" onPress={submit} loading={busy} />
      <Pressable onPress={() => router.back()}>
        <Text style={{ color: colors.primary, textAlign: 'center', fontWeight: '600' }}>Back to sign in</Text>
      </Pressable>
    </AuthShell>
  );
}