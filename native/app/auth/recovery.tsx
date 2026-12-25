import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '../../components/Screen';
import { colors, typeScale } from '../../constants/theme';
import { supabase } from '../../lib/supabase';

export default function RecoveryScreen() {
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [busy, setBusy] = useState(false);
  async function save() {
    if (!supabase) { Alert.alert('Supabase not configured'); return; }
    if (password.length < 8) { Alert.alert('Password too short', 'Use at least 8 characters.'); return; }
    if (password !== confirm) { Alert.alert('Passwords do not match'); return; }
    setBusy(true);
    try { const { error } = await supabase.auth.updateUser({ password }); if (error) throw error; Alert.alert('Password updated', 'Your password has been changed.', [{ text: 'Continue', onPress: () => router.replace('/(tabs)') }]); }
    catch (error) { Alert.alert('Could not update password', error instanceof Error ? error.message : 'Please reopen the reset link and try again.'); }
    finally { setBusy(false); }
  }
  return <Screen><Text style={styles.eyebrow}>ACCOUNT SECURITY</Text><Text style={styles.title}>Set a new password</Text><Text style={styles.subtitle}>Choose a new password for your MOAFANS account.</Text><TextInput accessibilityLabel="New password" secureTextEntry value={password} onChangeText={setPassword} placeholder="At least 8 characters" placeholderTextColor={colors.muted} style={styles.input} /><TextInput accessibilityLabel="Confirm new password" secureTextEntry value={confirm} onChangeText={setConfirm} placeholder="Confirm password" placeholderTextColor={colors.muted} style={styles.input} /><Pressable disabled={busy} onPress={() => void save()} style={styles.button}><Text style={styles.buttonText}>{busy ? 'Saving…' : 'Save new password'}</Text></Pressable></Screen>;
}
const styles = StyleSheet.create({ eyebrow: { color: colors.brand, fontSize: 10, fontWeight: '800', letterSpacing: 1.8, marginTop: 34 }, title: { ...typeScale.pageTitle, color: colors.ink, marginTop: 8 }, subtitle: { color: colors.muted, fontSize: 14, marginVertical: 18 }, input: { height: 52, borderRadius: 15, backgroundColor: colors.surface, paddingHorizontal: 15, color: colors.ink, marginBottom: 11 }, button: { height: 52, borderRadius: 26, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 8 }, buttonText: { color: 'white', fontSize: 13, fontWeight: '800' } });
