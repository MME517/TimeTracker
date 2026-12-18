import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { PrefsProvider, useTheme } from '../context/PrefsContext';

function Gate() {
  const { user, loading } = useAuth();
  const { colors, scheme } = useTheme();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }
  // Stack.Protected: the signed-out user cannot reach (tabs) even by deep link
  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!!user}><Stack.Screen name="(tabs)" /></Stack.Protected>
        <Stack.Protected guard={!user}><Stack.Screen name="(auth)" /></Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <PrefsProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </PrefsProvider>
  );
}