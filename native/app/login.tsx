import { useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Link, router } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Screen } from '../components/Screen';
import { colors, typeScale } from '../constants/theme';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [terms, setTerms] = useState(false); const [privacy, setPrivacy] = useState(false); const [busy, setBusy] = useState(false);
  async function submit() {
    if (!supabase) { Alert.alert('Supabase not configured', 'Add the Supabase URL and publishable key to native/.env.local.'); return; }
    if (!email.trim() || !password) { Alert.alert('Missing details', 'Enter your email and password to continue.'); return; }
    if (mode === 'signup' && (!terms || !privacy)) { Alert.alert('Consent required', 'Please accept both the Terms of Service and Privacy Policy.'); return; }
    setBusy(true);
    try {
      const result = mode === 'login'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password, options: { data: { terms_version: '2026-12-15', privacy_version: '2026-12-15', community_policy_version: '2026-12-15' } } });
      if (result.error) throw result.error;
      if (mode === 'signup' && !result.data.session) Alert.alert('Verify your email', 'Check your inbox for a verification link before signing in.');
      else { Alert.alert(mode === 'login' ? 'Welcome back' : 'Account created', mode === 'login' ? 'You are now signed in.' : 'Your account is ready.'); router.replace('/(tabs)'); }
    } catch (error) { Alert.alert('Could not continue', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  async function continueWith(provider: 'google' | 'apple' | 'kakao') {
    if (!supabase) { Alert.alert('Supabase not configured', 'Add the Supabase URL and publishable key to native/.env.local.'); return; }
    setBusy(true);
    try {
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
      if (error) throw error;
      if (!data.url) throw new Error('Supabase did not return a sign-in URL.');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success') return;
      const callback = Linking.parse(result.url);
      const code = typeof callback.queryParams?.code === 'string' ? callback.queryParams.code : null;
      if (!code) throw new Error('The sign-in callback did not include an authorization code.');
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) throw exchangeError;
      router.replace('/(tabs)');
    } catch (error) { Alert.alert('Could not continue', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  async function resetPassword() {
    if (!supabase) { Alert.alert('Supabase not configured', 'Add the Supabase URL and publishable key to native/.env.local.'); return; }
    if (!email.trim()) { Alert.alert('Email required', 'Enter your account email first.'); return; }
    setBusy(true);
    try { const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: Linking.createURL('auth/recovery') }); if (error) throw error; Alert.alert('Check your email', 'If an account exists for this email, a password reset link will arrive shortly.'); }
    catch (error) { Alert.alert('Could not send the link', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setBusy(false); }
  }
  return <Screen><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}><Link href="/(tabs)" style={styles.back}>‹  MOAFANS</Link><Text style={styles.eyebrow}>WELCOME TO MOAFANS</Text><Text style={styles.title}>{mode === 'login' ? 'Find your people.' : 'Join your community.'}</Text><Text style={styles.subtitle}>Sign in or create an account to connect through what you love.</Text>
    <Text style={styles.label}>Email address</Text><TextInput autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.muted} style={styles.input} />
    <Text style={styles.label}>Password</Text><TextInput autoCapitalize="none" secureTextEntry value={password} onChangeText={setPassword} placeholder="At least 8 characters" placeholderTextColor={colors.muted} style={styles.input} />
    {mode === 'login' && <Pressable onPress={() => void resetPassword()}><Text style={styles.forgot}>Forgot password?</Text></Pressable>}
    {mode === 'signup' && <View style={styles.consent}><Switch value={terms} onValueChange={setTerms} trackColor={{ true: colors.brand }} /><Text style={styles.consentText}>I agree to the Terms of Service</Text><Switch value={privacy} onValueChange={setPrivacy} trackColor={{ true: colors.brand }} /><Text style={styles.consentText}>I agree to the Privacy Policy</Text></View>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => void submit()} style={[styles.primary, busy && { opacity: 0.7 }]}>{busy ? <ActivityIndicator color="white" /> : <Text style={styles.primaryText}>{mode === 'login' ? 'Log in' : 'Create account'}</Text>}</Pressable>
    <Text style={styles.or}>OR CONTINUE WITH</Text>{([{ label: 'Google', key: 'google' }, { label: 'Apple', key: 'apple' }, { label: 'Kakao', key: 'kakao' }] as const).map((provider) => <Pressable key={provider.key} disabled={busy} onPress={() => void continueWith(provider.key)} style={styles.social}><Text style={styles.socialText}>{provider.label}</Text></Pressable>)}
    <Pressable onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}><Text style={styles.switch}>{mode === 'login' ? 'New to MOAFANS?  Create an account' : 'Already have an account?  Log in'}</Text></Pressable>
    <Text style={styles.draft}>Consent versions are recorded at signup. Publish final policy pages before public release.</Text>
  </KeyboardAvoidingView></Screen>;
}
const styles = StyleSheet.create({ back: { color: colors.ink, fontSize: 15, fontWeight: '800', marginBottom: 36 }, eyebrow: { color: colors.brand, fontSize: 10, fontWeight: '800', letterSpacing: 1.8 }, title: { ...typeScale.display, color: colors.ink, marginTop: 8 }, subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 24 }, label: { color: colors.ink, fontSize: 12, fontWeight: '700', marginBottom: 7, marginTop: 10 }, input: { height: 52, borderRadius: 15, paddingHorizontal: 15, backgroundColor: colors.surface, color: colors.ink, fontSize: 14 }, forgot: { alignSelf: 'flex-end', color: colors.brand, fontSize: 11, fontWeight: '700', marginTop: 9 }, consent: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 14, columnGap: 8, rowGap: 3 }, consentText: { color: colors.ink, fontSize: 11, marginRight: 10 }, primary: { height: 52, borderRadius: 26, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 22 }, primaryText: { color: 'white', fontWeight: '800', fontSize: 14 }, or: { color: colors.muted, textAlign: 'center', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginTop: 23, marginBottom: 12 }, social: { height: 48, borderRadius: 15, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginBottom: 8, backgroundColor: colors.surface }, socialText: { color: colors.ink, fontWeight: '700', fontSize: 13 }, switch: { color: colors.brand, textAlign: 'center', marginTop: 16, fontSize: 12, fontWeight: '700' }, draft: { textAlign: 'center', color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 22 } });
