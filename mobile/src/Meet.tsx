import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, Switch, Text, View } from 'react-native';
import { describe, request, type SavedChart } from './api';
import { Button, color, ErrorNotice, Field, shared } from './theme';

type Signs = { sun: string | null; moon: string | null; rising: string | null };
type Person = { userId: string; displayName: string; bio?: string | null; lookingFor?: string | null; photoUrl?: string | null; signs: Signs };
type Conversation = { person: Person; lastMessage: { id: number; body: string; fromMe: boolean; createdAt: string }; unread: number };
type DirectMessage = { id: number; fromMe: boolean; body: string; createdAt: string };
type OwnProfile = { displayName: string; bio: string | null; lookingFor: string | null; isPublic: boolean; chartEventId?: number | null };

const lookingFor: Record<string, string> = { friends: 'Friends', dating: 'Dating', networking: 'Networking', anything: 'Open to anything' };
const signsList = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
const reasons: [string, string][] = [['spam', 'Spam'], ['harassment', 'Harassment'], ['inappropriate', 'Inappropriate content'],
  ['fake', 'Fake or impersonation'], ['underage', 'Seems under 18'], ['other', 'Something else']];

const signsLine = (s: Signs) => [s.sun && '☉ ' + s.sun, s.moon && '☽ ' + s.moon, s.rising && '↑ ' + s.rising].filter(Boolean).join('  ·  ');

function Avatar({ person, size = 48 }: { person: Person; size?: number }) {
  return person.photoUrl
    ? <Image accessibilityLabel={person.displayName} source={{ uri: person.photoUrl }} style={{ width: size, height: size, borderRadius: size / 2 }} />
    : <View accessibilityElementsHidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.raised, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: color.violet, fontWeight: '700', fontSize: size * 0.42 }}>{(person.displayName || '?').charAt(0).toUpperCase()}</Text>
    </View>;
}

export function Meet({ charts, demo, onChanged }: { charts: SavedChart[]; demo: boolean; onChanged: () => void }) {
  const [view, setView] = useState<'discover' | 'messages' | 'profile'>('discover');
  const [chat, setChat] = useState<Person | null>(null);

  if (demo) return <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }}>
    <Text accessibilityRole="header" style={shared.title}>Meet people</Text>
    <Text style={shared.muted}>Create an account to meet other Pythia members and send messages.</Text>
  </ScrollView>;

  if (chat) return <Thread person={chat} onBack={() => { setChat(null); onChanged(); }} />;

  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14 }}>
    <Text accessibilityRole="header" style={shared.title}>Meet people</Text>
    <View style={shared.row}>
      <Button label="Discover" selected={view === 'discover'} onPress={() => setView('discover')} />
      <Button label="Messages" selected={view === 'messages'} onPress={() => setView('messages')} />
      <Button label="My profile" selected={view === 'profile'} onPress={() => setView('profile')} />
    </View>
    {view === 'discover' && <Discover onMessage={setChat} />}
    {view === 'messages' && <Inbox onOpen={setChat} />}
    {view === 'profile' && <MyProfile charts={charts} />}
    <Text style={shared.detail}>
      Only members with a public profile appear here. Pythia has no tolerance for objectionable content or abusive users: block or report anyone from their conversation, and we will review reports. Questions: d@dominique.cc.
    </Text>
  </ScrollView>;
}

function Discover({ onMessage }: { onMessage: (person: Person) => void }) {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [q, setQ] = useState('');
  const [looking, setLooking] = useState('');
  const [sign, setSign] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      const query = new URLSearchParams();
      if (q.trim()) query.set('q', q.trim());
      if (looking) query.set('lookingFor', looking);
      if (sign) query.set('sign', sign);
      try {
        const result = await request<Person[]>('/meet/discover?' + query);
        if (active) { setPeople(result); setError(''); }
      } catch (failure) { if (active) setError(describe(failure)); }
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [q, looking, sign]);

  return <View style={shared.stack}>
    <Field label="Search names and bios" value={q} onChangeText={setQ} autoCapitalize="none" />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      <Button label="Anyone" selected={!looking} onPress={() => setLooking('')} />
      {Object.entries(lookingFor).map(([id, label]) => <Button key={id} label={label} selected={looking === id} onPress={() => setLooking(looking === id ? '' : id)} />)}
    </ScrollView>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      <Button label="Any sign" selected={!sign} onPress={() => setSign('')} />
      {signsList.map(name => <Button key={name} label={name} selected={sign === name} onPress={() => setSign(sign === name ? '' : name)} />)}
    </ScrollView>
    <ErrorNotice>{error}</ErrorNotice>
    {people === null && !error && <ActivityIndicator accessibilityLabel="Loading" color={color.violet} />}
    {people?.length === 0 && <Text style={shared.muted}>No one matches yet. Check back soon, or make your own profile public so others can find you.</Text>}
    {people?.map(person => <View key={person.userId} style={[shared.panel, { flexDirection: 'row', gap: 12 }]}>
      <Avatar person={person} size={56} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={shared.heading}>{person.displayName}</Text>
        {!!person.lookingFor && <Text style={shared.label}>{(lookingFor[person.lookingFor] || person.lookingFor).toUpperCase()}</Text>}
        <Text style={shared.detail}>{signsLine(person.signs)}</Text>
        {!!person.bio && <Text style={shared.body}>{person.bio}</Text>}
        <View style={{ alignSelf: 'flex-start', marginTop: 6 }}><Button label="Message" onPress={() => onMessage(person)} /></View>
      </View>
    </View>)}
  </View>;
}

function Inbox({ onOpen }: { onOpen: (person: Person) => void }) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  const [blocked, setBlocked] = useState<{ userId: string; displayName: string }[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await request<Conversation[]>('/meet/conversations'));
      setBlocked(await request('/meet/blocks'));
      setError('');
    } catch (failure) { setError(describe(failure)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return <View style={shared.stack}>
    <ErrorNotice>{error}</ErrorNotice>
    {items === null && !error && <ActivityIndicator accessibilityLabel="Loading" color={color.violet} />}
    {items?.length === 0 && <Text style={shared.muted}>No messages yet. Find someone in Discover and say hello.</Text>}
    {items?.map(item => <View key={item.person.userId} style={[shared.panel, { flexDirection: 'row', gap: 12, alignItems: 'center' }]}>
      <Avatar person={item.person} size={44} />
      <View style={{ flex: 1 }}>
        <Text style={shared.heading}>{item.person.displayName}</Text>
        <Text numberOfLines={1} style={shared.detail}>{item.lastMessage.fromMe ? 'You: ' : ''}{item.lastMessage.body}</Text>
      </View>
      {item.unread > 0 && <Text style={[shared.label, { color: color.red }]}>{item.unread} new</Text>}
      <Button label="Open" kind="secondary" onPress={() => onOpen(item.person)} />
    </View>)}
    {blocked.length > 0 && <View style={shared.panel}>
      <Text style={shared.label}>BLOCKED PEOPLE</Text>
      {blocked.map(person => <View key={person.userId} style={shared.spread}>
        <Text style={shared.body}>{person.displayName}</Text>
        <Button label="Unblock" kind="ghost" onPress={() => { void request('/meet/blocks/' + person.userId, 'DELETE').then(load).catch(failure => Alert.alert("Couldn't unblock", describe(failure))); }} />
      </View>)}
    </View>}
  </View>;
}

function Thread({ person, onBack }: { person: Person; onBack: () => void }) {
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const lastId = useRef(0);
  const scroll = useRef<ScrollView>(null);

  const load = useCallback(async (initial: boolean) => {
    try {
      const result = await request<{ messages: DirectMessage[] }>('/meet/messages/' + person.userId + (initial ? '' : '?after=' + lastId.current));
      if (initial) setMessages(result.messages);
      else if (result.messages.length) setMessages(list => [...list, ...result.messages.filter(item => !list.some(old => old.id === item.id))]);
      if (result.messages.length) lastId.current = Math.max(lastId.current, ...result.messages.map(item => item.id));
    } catch (failure) { if (initial) setError(describe(failure)); }
  }, [person.userId]);

  useEffect(() => {
    void load(true);
    const timer = setInterval(() => void load(false), 8000);
    return () => clearInterval(timer);
  }, [load]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true); setError('');
    try {
      const sent = await request<DirectMessage>('/meet/messages/' + person.userId, 'POST', { body });
      lastId.current = Math.max(lastId.current, sent.id);
      setMessages(list => [...list, sent]); setText('');
    } catch (failure) { setError(describe(failure)); }
    finally { setSending(false); }
  }

  function block() {
    Alert.alert('Block ' + person.displayName + '?', "You won't see each other or be able to message.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: () => { void request('/meet/blocks/' + person.userId, 'POST').then(onBack).catch(failure => setError(describe(failure))); } },
    ]);
  }

  function report() {
    const lastTheirs = [...messages].reverse().find(item => !item.fromMe);
    Alert.alert('Report ' + person.displayName, 'Choose a reason. They will also be blocked for you.', [
      ...reasons.map(([id, label]) => ({ text: label, onPress: () => {
        void request('/meet/reports', 'POST', { userId: person.userId, reason: id, messageId: lastTheirs?.id })
          .then(() => Alert.alert('Thanks', "We'll review this report. They've been blocked for you.", [{ text: 'OK', onPress: onBack }]))
          .catch(failure => setError(describe(failure)));
      } })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  return <View style={{ flex: 1 }}>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
      contentContainerStyle={{ padding: 20, gap: 10 }}>
      <View style={shared.row}>
        <Button label="← Back" kind="ghost" onPress={onBack} />
        <Avatar person={person} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={shared.heading}>{person.displayName}</Text>
          <Text style={shared.detail}>{signsLine(person.signs)}</Text>
        </View>
      </View>
      <View style={shared.row}>
        <Button label="Report" kind="ghost" onPress={report} />
        <Button label="Block" kind="ghost" onPress={block} />
      </View>
      {messages.length === 0 && !error && <Text style={shared.muted}>Say hello to {person.displayName}.</Text>}
      {messages.map(item => <View key={item.id} style={[shared.panel, { maxWidth: '85%', alignSelf: item.fromMe ? 'flex-end' : 'flex-start',
        backgroundColor: item.fromMe ? color.raised : color.surface }]}>
        <Text selectable style={shared.body}>{item.body}</Text>
      </View>)}
      <ErrorNotice>{error}</ErrorNotice>
      <Field label="Message" multiline maxLength={2000} value={text} onChangeText={setText} editable={!sending} style={{ minHeight: 65, textAlignVertical: 'top' }} />
      <Button label="Send" busy={sending} disabled={!text.trim()} onPress={() => void send()} />
    </ScrollView>
  </View>;
}

function MyProfile({ charts }: { charts: SavedChart[] }) {
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [looking, setLooking] = useState('');
  const [chartId, setChartId] = useState<number | null>(null);
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    void request<OwnProfile>('/profile').then(profile => {
      setName(profile.displayName || ''); setBio(profile.bio || ''); setLooking(profile.lookingFor || '');
      setChartId(profile.chartEventId ? Number(profile.chartEventId) : null); setIsPublic(profile.isPublic);
    }).catch(failure => setError(describe(failure))).finally(() => setLoaded(true));
  }, []);

  async function save() {
    setSaving(true); setError(''); setNote('');
    try {
      await request('/profile', 'PUT', { displayName: name, bio, lookingFor: looking || null, chartEventId: chartId, isPublic });
      setNote(isPublic ? 'Saved. Your profile is public.' : 'Saved. Your profile is private.');
    } catch (failure) { setError(describe(failure)); }
    finally { setSaving(false); }
  }

  if (!loaded) return <ActivityIndicator accessibilityLabel="Loading" color={color.violet} />;
  return <View style={shared.stack}>
    <Text style={shared.muted}>A public profile shows other members your display name, bio, what you’re looking for and your birth chart, including birth date, time and place, and lets them message you.</Text>
    <Field label="Display name" value={name} onChangeText={setName} maxLength={80} />
    <Field label="Bio" value={bio} onChangeText={setBio} multiline maxLength={500} style={{ minHeight: 80, textAlignVertical: 'top' }} />
    <Text style={shared.label}>LOOKING FOR</Text>
    <View style={shared.row}>{Object.entries(lookingFor).map(([id, label]) =>
      <Button key={id} label={label} selected={looking === id} onPress={() => setLooking(looking === id ? '' : id)} />)}</View>
    <Text style={shared.label}>YOUR BIRTH CHART</Text>
    {charts.length === 0 && <Text style={shared.muted}>Save your own birth chart in the Charts tab first.</Text>}
    <View style={shared.row}>{charts.map(chart =>
      <Button key={chart.event_id} label={chart.label} selected={chartId === chart.event_id} onPress={() => setChartId(chartId === chart.event_id ? null : chart.event_id)} />)}</View>
    <View style={shared.spread}>
      <Text style={shared.body}>Public profile</Text>
      <Switch accessibilityLabel="Public profile" value={isPublic} onValueChange={setIsPublic} trackColor={{ true: color.violet }} />
    </View>
    <ErrorNotice>{error}</ErrorNotice>
    {!!note && <Text accessibilityLiveRegion="polite" style={[shared.muted, { color: color.gold }]}>{note}</Text>}
    <Button label="Save profile" busy={saving} onPress={() => void save()} />
    <Button label="Privacy policy" kind="ghost" onPress={() => void Linking.openURL('https://pythia-astrology.com/privacy')} />
  </View>;
}
