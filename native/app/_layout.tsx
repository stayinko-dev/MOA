import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../constants/theme';
import { AuthProvider } from '../lib/AuthProvider';

export default function RootLayout() {
  return <AuthProvider><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}><Stack.Screen name="(tabs)" /><Stack.Screen name="login" options={{ presentation: 'modal', gestureEnabled: true }} /><Stack.Screen name="auth/recovery" options={{ presentation: 'modal', gestureEnabled: true }} /></Stack></AuthProvider>;
}
