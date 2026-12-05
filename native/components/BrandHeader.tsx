import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Link } from 'expo-router';
import { colors, typeScale } from '../constants/theme';
import { useAuth } from '../lib/AuthProvider';

export function BrandHeader() {
  const { session } = useAuth();
  return <View style={styles.row}><Text style={styles.brand}>MOA<Text style={styles.muted}>FANS</Text></Text><View style={styles.actions}><Link href="/(tabs)/activities" asChild><Pressable accessibilityRole="button" accessibilityLabel="Notifications" style={styles.icon}><Ionicons name="notifications-outline" size={21} color={colors.ink} /></Pressable></Link><Link href={session ? '/(tabs)/profile' : '/login'} asChild><Pressable accessibilityRole="button" style={styles.login}><Text style={styles.loginText}>{session ? 'Profile' : 'Log in'}</Text></Pressable></Link></View></View>;
}
const styles = StyleSheet.create({ row: { height: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }, brand: { color: colors.ink, fontSize: 24, fontWeight: '900', letterSpacing: -1.5 }, muted: { color: colors.muted }, actions: { flexDirection: 'row', alignItems: 'center', gap: 12 }, icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }, login: { minHeight: 42, paddingHorizontal: 17, justifyContent: 'center', borderRadius: 24, backgroundColor: colors.ink }, loginText: { ...typeScale.label, color: 'white' } });
