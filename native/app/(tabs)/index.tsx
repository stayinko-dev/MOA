import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, router, useFocusEffect } from 'expo-router';
import { BrandHeader } from '../../components/BrandHeader';
import { Screen } from '../../components/Screen';
import { colors, typeScale } from '../../constants/theme';
import { useAuth } from '../../lib/AuthProvider';
import { getHomeFeed, togglePostLike, type FeedPost } from '../../lib/feedApi';
import { supabase } from '../../lib/supabase';

const previewPosts: FeedPost[] = [
  { id: 'preview-1', userId: '', displayName: 'Mina Park', username: 'mina.moves', body: 'A quiet morning walk along the Han River. Anyone know a good coffee spot nearby?', createdAt: '', likeCount: 128, commentCount: 18, likedByMe: false },
  { id: 'preview-2', userId: '', displayName: 'Alex Rivera', username: 'alexlearnskorean', body: 'Today’s small win: I finally ordered lunch in Korean without switching to English ☀️', createdAt: '', likeCount: 86, commentCount: 24, likedByMe: false },
];

export default function HomeScreen() {
  const { session } = useAuth();
  const [posts, setPosts] = useState<FeedPost[]>(previewPosts);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [feedError, setFeedError] = useState('');
  useFocusEffect(useCallback(() => {
    if (!supabase) { setPosts(previewPosts); setLoading(false); return; }
    let active = true; setLoading(true); setFeedError('');
    void getHomeFeed(session?.user.id ?? null).then((items) => { if (active) setPosts(items); })
      .catch((error: unknown) => { if (active) { setPosts([]); setFeedError(error instanceof Error ? error.message : 'Could not load posts.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session?.user.id]));

  async function onLike(post: FeedPost) {
    if (post.id.startsWith('preview-')) { Alert.alert('Preview post', 'Live likes will work after connecting the MOAFANS database.'); return; }
    if (!session) { router.push('/login'); return; }
    const wasLiked = post.likedByMe;
    setPosts((current) => current.map((item) => item.id === post.id ? { ...item, likedByMe: !wasLiked, likeCount: item.likeCount + (wasLiked ? -1 : 1) } : item));
    try { await togglePostLike(post.id, wasLiked); }
    catch (error) { setPosts((current) => current.map((item) => item.id === post.id ? { ...item, likedByMe: wasLiked, likeCount: item.likeCount + (wasLiked ? 1 : -1) } : item)); Alert.alert('Could not update like', error instanceof Error ? error.message : 'Please try again.'); }
  }

  return <Screen><BrandHeader /><Text style={styles.kicker}>MOAFANS COMMUNITY</Text><Text style={styles.title}>Find your people.</Text><Text style={styles.subtitle}>Good things happen when interests connect.</Text>
    {!supabase && <View style={styles.preview}><Text style={styles.previewText}>Preview feed · Connect Supabase to load live posts</Text></View>}
    <Link href="/(tabs)/create" asChild><Pressable style={styles.composer}><View style={styles.avatar}><Text style={styles.avatarText}>M</Text></View><View style={{ flex: 1 }}><Text style={styles.composeTitle}>What’s on your mind?</Text><Text style={styles.composeHint}>Write a post or create a short</Text></View><Text style={styles.plus}>＋</Text></Pressable></Link>
    <View style={styles.sectionHead}><Text style={styles.sectionTitle}>From your community</Text><Text style={styles.seeAll}>Latest</Text></View>
    {loading ? <ActivityIndicator color={colors.brand} style={{ marginTop: 36 }} /> : feedError ? <View style={styles.empty}><Text style={styles.emptyTitle}>Could not load the feed</Text><Text style={styles.emptyText}>{feedError}</Text></View> : posts.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>Your feed is ready for a first post</Text><Text style={styles.emptyText}>Follow communities and creators to see what they share.</Text></View> : posts.map((post) => <View key={post.id} style={styles.post}><View style={styles.postHead}><View style={[styles.personAvatar, { backgroundColor: post.username === 'mina.moves' ? colors.brandSoft : colors.surfaceAlt }]}><Text style={styles.avatarText}>{post.displayName.slice(0, 1).toUpperCase()}</Text></View><View style={{ flex: 1 }}><Pressable disabled={post.id.startsWith('preview-')} onPress={() => router.push({ pathname: '/member/[id]', params: { id: post.userId } })}><Text style={styles.name}>{post.displayName}</Text><Text style={styles.handle}>@{post.username}{post.createdAt ? ` · ${new Date(post.createdAt).toLocaleDateString()}` : ' · sample'}</Text></Pressable></View><Text style={styles.more}>•••</Text></View><Text style={styles.body}>{post.body}</Text><View style={styles.postActions}><Pressable accessibilityRole="button" accessibilityLabel={post.likedByMe ? 'Unlike post' : 'Like post'} onPress={() => void onLike(post)}><Text style={[styles.action, post.likedByMe && styles.liked]}>{post.likedByMe ? '♥' : '♡'}  {post.likeCount}</Text></Pressable><Pressable accessibilityRole="button" onPress={() => post.id.startsWith('preview-') ? Alert.alert('Preview post', 'Comments will show here once the MOAFANS database is connected.') : router.push({ pathname: '/post/[id]', params: { id: post.id } })}><Text style={styles.action}>○  {post.commentCount}</Text></Pressable><Pressable accessibilityRole="button" onPress={() => Alert.alert('Share', 'Post sharing is coming in the next feature slice.')}><Text style={styles.action}>↗  Share</Text></Pressable></View></View>)}
  </Screen>;
}
const styles = StyleSheet.create({ kicker: { color: colors.brand, fontSize: 10, fontWeight: '800', letterSpacing: 2 }, title: { ...typeScale.display, marginTop: 8, color: colors.ink }, subtitle: { ...typeScale.body, color: colors.muted, marginTop: 7, marginBottom: 22 }, preview: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.brandSoft, marginBottom: 12 }, previewText: { color: colors.ink, fontSize: 10, fontWeight: '700' }, composer: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, backgroundColor: colors.surface }, avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }, avatarText: { fontWeight: '800', color: colors.ink }, composeTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' }, composeHint: { color: colors.muted, fontSize: 11, marginTop: 4 }, plus: { color: colors.brand, fontSize: 25 }, sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 27, marginBottom: 12 }, sectionTitle: { ...typeScale.sectionTitle, color: colors.ink }, seeAll: { color: colors.brand, fontWeight: '700', fontSize: 12 }, post: { padding: 16, marginBottom: 12, backgroundColor: colors.surface, borderRadius: 20 }, postHead: { flexDirection: 'row', alignItems: 'center', gap: 10 }, personAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, name: { color: colors.ink, fontWeight: '700', fontSize: 13 }, handle: { color: colors.muted, fontSize: 11, marginTop: 3 }, more: { color: colors.muted, letterSpacing: 2 }, body: { ...typeScale.body, color: colors.ink, marginTop: 14 }, postActions: { flexDirection: 'row', gap: 22, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 15, paddingTop: 12 }, action: { color: colors.muted, fontSize: 11, fontWeight: '600' }, liked: { color: colors.accent }, empty: { padding: 20, backgroundColor: colors.surface, borderRadius: 18, marginTop: 12 }, emptyTitle: { color: colors.ink, fontWeight: '800', fontSize: 14 }, emptyText: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 } });
