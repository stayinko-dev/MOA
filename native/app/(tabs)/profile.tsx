import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';
import { Screen } from '../../components/Screen';
import { colors, typeScale } from '../../constants/theme';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/AuthProvider';
import { normalizeUsername, toggleInterest, usernameError } from '../../lib/profileValidation';

const topics = ['Language Exchange', 'Travel', 'Cooking', 'Beauty', 'Fitness', 'Help', 'Housing'];
type Profile = { username: string; display_name: string; bio: string; region: string; language: 'en' | 'ko'; interests: string[] };
const emptyProfile: Profile = { username: '', display_name: '', bio: '', region: '', language: 'en', interests: [] };

export default function ProfileScreen() {
  const { session, loading, logout } = useAuth();
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [fetching, setFetching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!session || !supabase) { setProfile(emptyProfile); return; }
    let active = true;
    setFetching(true); setMessage('');
    void (async () => {
      try {
        const { data, error } = await supabase.from('profiles').select('username,display_name,bio,region,language,interests').eq('id', session.user.id).maybeSingle();
        if (!active) return;
        if (error) setMessage(error.message);
        else if (data) setProfile({ ...emptyProfile, ...data, interests: data.interests ?? [] });
      } catch (error) { if (active) setMessage(error instanceof Error ? error.message : 'Unable to load your profile.'); }
      finally { if (active) setFetching(false); }
    })();
    return () => { active = false; };
  }, [session?.user.id]);

  function update<K extends keyof Profile>(key: K, value: Profile[K]) { setProfile((prev) => ({ ...prev, [key]: value })); }
  function onToggleInterest(topic: string) {
    setProfile((prev) => ({ ...prev, interests: toggleInterest(prev.interests, topic) }));
  }
  async function save() {
    if (!session || !supabase) return;
    const username = normalizeUsername(profile.username);
    const invalidUsername = usernameError(username);
    if (invalidUsername) { Alert.alert('Choose a valid username', invalidUsername); return; }
    if (!profile.display_name.trim()) { Alert.alert('Display name required', 'Add the name people will see on your profile.'); return; }
    setSaving(true); setMessage('');
    try {
      const { data: duplicate, error: lookupError } = await supabase.from('profiles').select('id').eq('username', username).neq('id', session.user.id).maybeSingle();
      if (lookupError) throw lookupError;
      if (duplicate) { Alert.alert('Username unavailable', 'That username is already in use.'); return; }
      const { error } = await supabase.from('profiles').upsert({ id: session.user.id, username, display_name: profile.display_name.trim(), bio: profile.bio.trim(), region: profile.region.trim() || null, language: profile.language, interests: profile.interests }, { onConflict: 'id' });
      if (error) throw error;
      setProfile((prev) => ({ ...prev, username }));
      Alert.alert('Profile saved', 'Your MOAFANS profile has been updated.');
    } catch (error) { Alert.alert('Could not save profile', error instanceof Error ? error.message : 'Please try again.'); }
    finally { setSaving(false); }
  }

  if (loading) return <Screen><ActivityIndicator color={colors.brand} /></Screen>;
  if (!session) return <Screen><Text style={styles.title}>Your profile</Text><Text style={styles.subtitle}>Sign in to set up your profile, follow creators, and join communities.</Text><Link href="/login" asChild><Pressable style={styles.button}><Text style={styles.buttonText}>Log in or sign up</Text></Pressable></Link></Screen>;

  return <Screen><View style={styles.header}><Text style={styles.title}>Your profile</Text><Pressable onPress={() => void logout().catch((error) => Alert.alert('Could not log out', error.message))} style={styles.outline}><Text style={styles.outlineText}>Log out</Text></Pressable></View><Text style={styles.subtitle}>Set up your profile so people with shared interests can find you.</Text>
    {fetching ? <ActivityIndicator color={colors.brand} /> : <View style={styles.card}>
      <Text style={styles.label}>Username</Text><TextInput autoCapitalize="none" autoCorrect={false} value={profile.username} onChangeText={(value) => update('username', value)} placeholder="your.name" placeholderTextColor={colors.muted} style={styles.input} maxLength={20} />
      <Text style={styles.label}>Display name</Text><TextInput value={profile.display_name} onChangeText={(value) => update('display_name', value)} placeholder="How people will see you" placeholderTextColor={colors.muted} style={styles.input} maxLength={50} />
      <Text style={styles.label}>Bio</Text><TextInput value={profile.bio} onChangeText={(value) => update('bio', value)} placeholder="A little about you" placeholderTextColor={colors.muted} style={[styles.input, styles.multiline]} multiline maxLength={240} />
      <Text style={styles.label}>Country or city</Text><TextInput value={profile.region} onChangeText={(value) => update('region', value)} placeholder="e.g. Seoul, South Korea" placeholderTextColor={colors.muted} style={styles.input} maxLength={80} />
      <Text style={styles.label}>Interests · choose up to 10</Text><View style={styles.topics}>{topics.map((topic) => { const selected = profile.interests.includes(topic); return <Pressable key={topic} accessibilityRole="checkbox" accessibilityState={{ checked: selected }} onPress={() => onToggleInterest(topic)} style={[styles.topic, selected && styles.topicSelected]}><Text style={[styles.topicText, selected && styles.topicTextSelected]}>{topic}</Text></Pressable>; })}</View>
      <Text style={styles.label}>App language</Text><View style={styles.languageRow}>{(['en', 'ko'] as const).map((language) => <Pressable key={language} onPress={() => update('language', language)} style={[styles.language, profile.language === language && styles.topicSelected]}><Text style={[styles.topicText, profile.language === language && styles.topicTextSelected]}>{language === 'en' ? 'English' : '한국어'}</Text></Pressable>)}</View>
      {!!message && <Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
      <Pressable disabled={saving} onPress={() => void save()} style={[styles.button, saving && { opacity: 0.65 }]}>{saving ? <ActivityIndicator color="white" /> : <Text style={styles.buttonText}>Save profile</Text>}</Pressable>
    </View>}
  </Screen>;
}
const styles = StyleSheet.create({ header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { ...typeScale.pageTitle, color: colors.ink }, subtitle: { color: colors.muted, marginTop: 9, marginBottom: 22, fontSize: 14, lineHeight: 21 }, outline: { minHeight: 40, paddingHorizontal: 15, justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 22 }, outlineText: { color: colors.ink, fontWeight: '700', fontSize: 12 }, card: { padding: 17, borderRadius: 20, backgroundColor: colors.surface }, label: { color: colors.ink, fontSize: 12, fontWeight: '700', marginTop: 13, marginBottom: 7 }, input: { minHeight: 48, borderRadius: 13, paddingHorizontal: 13, backgroundColor: colors.paper, color: colors.ink, fontSize: 13 }, multiline: { height: 82, paddingTop: 12, textAlignVertical: 'top' }, topics: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 4 }, topic: { paddingVertical: 8, paddingHorizontal: 11, borderWidth: 1, borderColor: colors.line, borderRadius: 18 }, topicSelected: { backgroundColor: colors.brandSoft, borderColor: colors.brand }, topicText: { color: colors.muted, fontSize: 11, fontWeight: '600' }, topicTextSelected: { color: colors.ink, fontWeight: '800' }, languageRow: { flexDirection: 'row', gap: 9 }, language: { paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line, borderRadius: 16 }, button: { minHeight: 49, marginTop: 19, alignItems: 'center', justifyContent: 'center', borderRadius: 25, backgroundColor: colors.ink }, buttonText: { color: 'white', fontSize: 13, fontWeight: '800' }, error: { color: colors.danger, fontSize: 11, marginTop: 10 } });
