import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { Session } from '@supabase/supabase-js';
import { asChart, auth, callbackUrl, describe, privacyUrl, request, type Chart, type SavedChart } from './api';
import { AuthScreen } from './Auth';
import { Chat, type AskAbout } from './Chat';
import { Meet } from './Meet';
import { SavedCharts, Sky } from './Charts';
import { Compare, type Comparison } from './Compare';
import { comparisonSampleChart, sample } from './demo';
import { Button, color, ErrorNotice, shared } from './theme';

const tabs = [
  { id: 'chat', name: 'Ask', icon: '✦' },
  { id: 'meet', name: 'Meet', icon: '☺' },
  { id: 'charts', name: 'Charts', icon: '◉' },
  { id: 'compare', name: 'Compare', icon: '∿' },
  { id: 'sky', name: 'Sky', icon: '☾' },
] as const;

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(!!auth);
  const [recovery, setRecovery] = useState(false);
  const [demo, setDemo] = useState(false);
  const [linkError, setLinkError] = useState('');
  const processingLink = useRef<string | null>(null);

  const handleLink = useCallback(async (url: string) => {
    if (!auth || (url !== callbackUrl && !url.startsWith(callbackUrl + '?') && !url.startsWith(callbackUrl + '#'))) return;
    if (processingLink.current === url) return;
    processingLink.current = url;
    setLinkError('');
    try {
      const parsed = new URL(url);
      const params = new URLSearchParams(parsed.hash.slice(1) || parsed.search);
      if (params.get('error')) throw new Error(params.get('error_description') || 'This sign-in link has expired.');
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      const code = params.get('code');
      const tokenHash = params.get('token_hash');
      const type = params.get('type');
      if (!code && !tokenHash && (!accessToken || !refreshToken)) throw new Error('This sign-in link is incomplete.');
      setRecovery(type === 'recovery');
      if (accessToken && refreshToken) {
        const { error } = await auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
        if (error) throw error;
      } else if (code) {
        const { error } = await auth.exchangeCodeForSession(code);
        if (error) throw error;
      } else if (tokenHash && (type === 'recovery' || type === 'email' || type === 'signup')) {
        const { error } = await auth.verifyOtp({ token_hash: tokenHash, type });
        if (error) throw error;
      } else {
        throw new Error('This sign-in link type is unsupported.');
      }
      setDemo(false);
    } catch (error) {
      setRecovery(false); setLinkError(describe(error)); processingLink.current = null;
    }
  }, []);

  useEffect(() => {
    if (!auth) return;
    const client = auth;
    let active = true;
    const { data } = client.onAuthStateChange((event, next) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      if (event === 'SIGNED_OUT') setRecovery(false);
      setSession(next);
    });
    function updateRefresh(state: string) {
      if (state === 'active') void client.startAutoRefresh();
      else void client.stopAutoRefresh();
    }
    const states = AppState.addEventListener('change', updateRefresh);
    const links = Linking.addEventListener('url', event => void handleLink(event.url));
    updateRefresh(AppState.currentState);
    (async () => {
      try {
        const url = await Linking.getInitialURL();
        if (url) await handleLink(url);
      } catch (error) { if (active) setLinkError(describe(error)); }
      finally { if (active) setLoading(false); }
    })();
    return () => {
      active = false; data.subscription.unsubscribe(); states.remove(); links.remove(); void client.stopAutoRefresh();
    };
  }, [handleLink]);

  return <SafeAreaProvider>
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      {loading ? <ActivityIndicator style={styles.loader} color={color.violet} />
      : (session || demo) && !recovery
        ? <Workspace key={session?.user.id || 'sample'} session={session} demo={!session} onExit={() => setDemo(false)} />
        : <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <AuthScreen recover={recovery} onRecovered={() => setRecovery(false)} onDemo={() => setDemo(true)} onLink={handleLink} linkError={linkError} />
        </KeyboardAvoidingView>}
    </SafeAreaView>
  </SafeAreaProvider>;
}

function Workspace({ session, demo, onExit }: { session: Session | null; demo: boolean; onExit: () => void }) {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('chat');
  const [visitedCompare, setVisitedCompare] = useState(false);
  const [visitedMeet, setVisitedMeet] = useState(false);
  const [unread, setUnread] = useState(0);
  const [ask, setAsk] = useState<AskAbout | null>(null);
  const [charts, setCharts] = useState<SavedChart[]>(demo ? [sample] : []);
  const [loading, setLoading] = useState(!demo);
  const [loadError, setLoadError] = useState('');
  const [accountError, setAccountError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const [skyDate, setSkyDate] = useState<string>();
  const userId = session?.user.id || '';
  const chatRef = useRef<ScrollView>(null);
  const scrollToReply = useRef(false);

  const loadCharts = useCallback(async () => {
    if (!userId) return;
    setLoading(true); setLoadError('');
    try {
      const rows = await request<(Omit<SavedChart, 'event_data'> & { event_data: Chart | string })[]>('/events/' + userId);
      setCharts(rows.map(asChart));
    } catch (failure) { setLoadError(describe(failure)); }
    finally { setLoading(false); }
  }, [userId]);

  useEffect(() => { void loadCharts(); }, [loadCharts]);

  const loadUnread = useCallback(async () => {
    if (demo || !userId) return;
    try { setUnread((await request<{ unread: number }>('/meet/unread')).unread); } catch { /* badge only */ }
  }, [demo, userId]);
  useEffect(() => {
    void loadUnread();
    const timer = setInterval(() => void loadUnread(), 30000);
    return () => clearInterval(timer);
  }, [loadUnread]);

  // "Ask AI" on a comparison: open a new chat with the charts selected and the reading as context.
  async function askAboutComparison(comparison: Comparison) {
    const ids: number[] = [];
    for (const key of [comparison.subjectA, comparison.subjectB]) {
      if (!key) continue;
      let id: number | null = null;
      if (key.startsWith('event:')) id = Number(key.slice(6));
      else if (key === 'user:' + userId) {
        try { id = Number((await request<{ chartEventId?: number | null }>('/profile')).chartEventId) || null; } catch { id = null; }
      }
      if (id !== null && Number.isInteger(id) && charts.some(chart => chart.event_id === id) && !ids.includes(id)) ids.push(id);
    }
    const context = comparison.summary.replace(/\s*\[\[aspect:\d+\]\]/g, '').slice(0, 8000);
    setAsk({ nonce: Date.now(), labelA: comparison.labelA, labelB: comparison.labelB, eventIds: ids, context });
    setTab('chat');
  }

  async function signOut() {
    if (demo) { onExit(); return; }
    setSigningOut(true); setAccountError('');
    try {
      const result = await auth?.signOut({ scope: 'local' });
      if (result?.error) throw result.error;
    } catch (failure) { setAccountError(describe(failure)); }
    finally { setSigningOut(false); }
  }

  async function deleteAccount() {
    setSigningOut(true); setAccountError('');
    try {
      await request('/account', 'DELETE');
      await auth?.signOut({ scope: 'local' });
    } catch (failure) { setAccountError(describe(failure)); }
    finally { setSigningOut(false); }
  }

  function confirmDelete() {
    Alert.alert('Delete your account?',
      'This permanently deletes your Pythia account, saved charts, chats and encryption keys. It can\'t be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete account', style: 'destructive', onPress: () => void deleteAccount() },
      ]);
  }

  function openAccount() {
    if (demo) { onExit(); return; }
    Alert.alert('Account', session?.user.email || undefined, [
      { text: 'Sign out', onPress: () => void signOut() },
      { text: 'Privacy policy', onPress: () => void Linking.openURL(privacyUrl) },
      { text: 'Delete account', style: 'destructive', onPress: confirmDelete },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={styles.bar}>
      <Text style={styles.wordmark}><Text style={{ color: color.gold }}>✦ </Text>Pythia</Text>
      <Button label={demo ? 'Exit sample' : 'Account'} kind="ghost" busy={signingOut} onPress={openAccount} />
    </View>
    {demo && <View style={styles.banner}><Text style={styles.bannerText}>Sample mode · Example data</Text></View>}
    {!!accountError && <View style={{ paddingHorizontal: 20 }}><ErrorNotice>{accountError}</ErrorNotice></View>}
    <ScrollView ref={chatRef} style={[styles.flex, tab !== 'chat' && styles.hidden]}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.content}
      onContentSizeChange={() => {
        if (!scrollToReply.current) return;
        scrollToReply.current = false;
        chatRef.current?.scrollToEnd({ animated: true });
      }}>
      <Chat demo={demo} userId={userId} charts={charts} ask={ask} onDate={date => { setSkyDate(date); setTab('sky'); }}
        onReply={() => { scrollToReply.current = true; }} />
    </ScrollView>
    <ScrollView style={[styles.flex, tab !== 'charts' && styles.hidden]}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.content}>
      <SavedCharts userId={userId} charts={charts} onSaved={loadCharts} demo={demo} loading={loading} loadError={loadError} />
    </ScrollView>
    <ScrollView style={[styles.flex, tab !== 'sky' && styles.hidden]}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={styles.content}>
      <Sky key={skyDate || 'today'} initialDate={skyDate} userId={userId} demo={demo} sample={sample.event_data} />
    </ScrollView>
    {visitedCompare && <View style={[styles.flex, tab !== 'compare' && styles.hidden]}>
      <Compare charts={demo ? [sample, comparisonSampleChart] : charts} demo={demo} loading={loading} loadError={loadError}
        onOpenCharts={() => setTab('charts')} onAskAI={comparison => void askAboutComparison(comparison)} />
    </View>}
    {visitedMeet && <View style={[styles.flex, tab !== 'meet' && styles.hidden]}>
      <Meet charts={charts} demo={demo} onChanged={() => void loadUnread()} />
    </View>}
    <View accessibilityRole="tablist" style={styles.nav}>
      {tabs.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.name} accessibilityState={{ selected: tab === item.id }}
        onPress={() => { if (item.id === 'compare') setVisitedCompare(true); if (item.id === 'meet') setVisitedMeet(true); setTab(item.id); }} style={({ pressed }) => [styles.tab, tab === item.id && styles.selected, pressed && { opacity: 0.72 }]}>
        <Text style={[styles.tabIcon, tab === item.id && styles.tabActive]}>{item.icon}</Text>
        <Text style={[styles.tabLabel, tab === item.id && styles.tabActive]}>{item.name}{item.id === 'meet' && unread > 0 ? ' (' + unread + ')' : ''}</Text>
      </Pressable>)}
    </View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.bg },
  flex: { flex: 1 },
  hidden: { display: 'none' },
  loader: { flex: 1 },
  wordmark: { color: color.text, fontSize: 24, fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif' },
  bar: { paddingHorizontal: 20, minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: color.line },
  banner: { backgroundColor: '#292239', paddingHorizontal: 20, paddingVertical: 7 },
  bannerText: { color: color.gold, fontSize: 13, fontWeight: '600' },
  content: { alignSelf: 'center', maxWidth: 720, width: '100%', paddingHorizontal: 20, paddingTop: 19, paddingBottom: 22, gap: 14 },
  nav: { flexDirection: 'row', paddingHorizontal: 14, gap: 9, paddingTop: 8, paddingBottom: 5, borderTopWidth: 1, borderColor: color.line, backgroundColor: color.bg },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 49, borderRadius: 13 },
  selected: { backgroundColor: color.raised },
  tabIcon: { color: color.muted, fontSize: 20, lineHeight: 23 },
  tabLabel: { color: color.muted, fontSize: 12, fontWeight: '700' },
  tabActive: { color: color.violet },
});
