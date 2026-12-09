import { Fragment, useEffect, useRef, useState } from 'react';
import { Alert, Linking, Share, Switch, Text, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import * as SecureStore from 'expo-secure-store';
import { File } from 'expo-file-system';
import {
  describe, privacyUrl, request, type Conversation, type KeyMaterial, type Message, type SavedChart,
} from './api';
import { deriveKey, encode, open, openText, seal, sealText } from './crypto';
import { parts } from './dates';
import { Button, color, ErrorNotice, Field, shared } from './theme';

type Attachment = { fileName: string; mimeType: string; data: string };
type ChatPage = { messages: Message[]; total: number };
type Reply = { response: string; conversationId?: number; messageId?: number };
type EncryptedSave = { conversationId: number | null; userMessageEncrypted: string; assistantResponseEncrypted: string };
const size = 40;
const attachmentLimit = 12 * 1024 * 1024;
const consentKey = 'pythia.aiConsent.v1';

// Ask once, before the first question leaves the device, for consent to send it to the AI provider.
async function aiConsent(): Promise<boolean> {
  if (await SecureStore.getItemAsync(consentKey) === 'yes') return true;
  return new Promise(resolve => Alert.alert('Before you ask',
    'To answer, Pythia sends your question, the chart details you include and any attached files to Google Gemini (Vertex AI) through Pythia\'s server. They aren\'t used for advertising.',
    [
      { text: 'Privacy policy', onPress: () => { void Linking.openURL(privacyUrl); resolve(false); } },
      { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Agree', onPress: () => { void SecureStore.setItemAsync(consentKey, 'yes'); resolve(true); } },
    ], { cancelable: true, onDismiss: () => resolve(false) }));
}
const prompts = ['What is a rising sign?', 'How do transits work?', 'What can synastry tell me?'];

function readMessage(message: Message, key: Uint8Array | null): Message {
  if (!message.isEncrypted || !key) return message;
  const { userMessageEncrypted, assistantResponseEncrypted, encryptionIVUser, encryptionIVAssistant } = message;
  if (!userMessageEncrypted || !assistantResponseEncrypted || !encryptionIVUser || !encryptionIVAssistant) return message;
  try {
    return { ...message,
      userMessage: openText(userMessageEncrypted, encryptionIVUser, key),
      assistantResponse: openText(assistantResponseEncrypted, encryptionIVAssistant, key),
    };
  } catch { return message; }
}

export type AskAbout = { nonce: number; labelA: string; labelB: string; eventIds: number[]; context: string };

export function Chat({ userId, charts, demo, onDate, onReply, ask }: {
  userId: string; charts: SavedChart[]; demo: boolean; onDate: (date: string) => void; onReply: () => void; ask?: AskAbout | null;
}) {
  const [askBanner, setAskBanner] = useState<AskAbout | null>(null);
  const [sessions, setSessions] = useState<Conversation[]>([]);
  const [conversation, setConversation] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [offset, setOffset] = useState(0);
  const [historyReady, setHistoryReady] = useState(true);
  const [question, setQuestion] = useState('');
  const [single, setSingle] = useState(false);
  const [answer, setAnswer] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState<'history' | 'context' | 'privacy' | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [progressed, setProgressed] = useState<number[]>([]);
  const [zones, setZones] = useState<Record<number, string>>({});
  const [includeTransits, setIncludeTransits] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [metadata, setMetadata] = useState<KeyMaterial | null>(null);
  const [keyError, setKeyError] = useState('');
  const [key, setKey] = useState<Uint8Array | null>(null);
  const [encrypt, setEncrypt] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recovery, setRecovery] = useState('');
  const [unsaved, setUnsaved] = useState<EncryptedSave | null>(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [sessionsReady, setSessionsReady] = useState(false);
  const working = useRef(false);

  async function loadSessions(openLatest = false) {
    setHistoryError('');
    try {
      const result = await request<{ sessions: Conversation[] }>('/chat-sessions/' + userId);
      setSessions(result.sessions);
      if (openLatest && result.sessions.length) {
        setConversation(result.sessions[0].conversationId);
        setHistoryReady(false);
      }
    } catch (failure) { setHistoryError(describe(failure)); }
    finally { setSessionsReady(true); }
  }

  async function loadKeys() {
    setKeyError('');
    try {
      const result = await request<KeyMaterial>('/crypto/keys/' + userId);
      setMetadata(result);
      if (result.exists) setEncrypt(true);
    } catch (failure) { setKeyError(describe(failure)); }
  }

  useEffect(() => {
    if (!demo) {
      void loadSessions(true);
      void loadKeys();
    }
  }, [demo, userId]);

  function fetchPage(id: number, at: number, limit = size) {
    return request<ChatPage>('/chat/' + userId + '/conversation/' + id + '?limit=' + limit + '&offset=' + at);
  }

  useEffect(() => {
    if (!conversation || demo) return;
    let active = true;
    setHistoryReady(false);
    setHistoryError('');
    (async () => {
      try {
        const first = await fetchPage(conversation, 0);
        const at = Math.max(0, first.total - size);
        const result = at ? await fetchPage(conversation, at) : first;
        if (active) { setMessages(result.messages); setOffset(at); setHistoryReady(true); }
      } catch (failure) { if (active) setHistoryError(describe(failure)); }
    })();
    return () => { active = false; };
  }, [conversation, demo, userId, historyVersion]);

  useEffect(() => {
    if (!ask) return;
    setAskBanner(ask);
    setPage(null); setSingle(false); setAnswer(''); setError(''); setQuestion('');
    setMessages([]); setOffset(0); setConversation(null); setHistoryReady(true);
    setSelected(ask.eventIds);
  }, [ask?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps

  function startChat(id: number | null) {
    if (busy || unsaved) return;
    setError(''); setPage(null); setSingle(false); setAnswer('');
    if (id === conversation && id !== null) return;
    setMessages([]); setOffset(0); setConversation(id); setHistoryReady(!id);
  }

  async function run(action: () => Promise<void>, setFailure = setError) {
    if (working.current) return;
    working.current = true;
    setBusy(true); setFailure('');
    try { await action(); }
    catch (failure) { setFailure(describe(failure)); }
    finally { working.current = false; setBusy(false); }
  }

  async function older() {
    if (!conversation || !offset) return;
    await run(async () => {
      const at = Math.max(0, offset - size);
      const result = await fetchPage(conversation, at, offset - at);
      setMessages(previous => [...result.messages, ...previous]); setOffset(at);
    });
  }

  function clear() {
    if (!conversation) return;
    Alert.alert('Clear this chat?', 'This deletes its saved messages.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear chat', style: 'destructive', onPress: () => void run(async () => {
        await request('/chat-conversation/' + userId + '/' + conversation, 'DELETE');
        setConversation(null); setMessages([]); setOffset(0); setHistoryReady(true);
        await loadSessions();
      }) },
    ]);
  }

  async function unlock() {
    if (!passphrase.trim() || !metadata) return;
    await run(async () => {
      if (metadata.exists) {
        const encrypted = recoveryMode ? metadata.encryptedMasterKeyRecovery : metadata.encryptedMasterKey;
        const iv = recoveryMode ? metadata.recoveryKeyIV : metadata.masterKeyIV;
        if (!encrypted || !iv) throw new Error('Recovery is unavailable for these keys.');
        const derived = await deriveKey(recoveryMode ? passphrase.trim() : passphrase, metadata.keyDerivationSalt);
        try { setKey(open(encrypted, iv, derived)); }
        catch { throw new Error(recoveryMode ? 'The recovery key did not match.' : 'The passphrase did not match.'); }
      } else {
        const salt = encode(Crypto.getRandomBytes(32));
        const master = Crypto.getRandomBytes(32);
        const code = encode(Crypto.getRandomBytes(32));
        const passKey = await deriveKey(passphrase, salt);
        const recoveryKey = await deriveKey(code, salt);
        const wrap = seal(master, passKey, Crypto.getRandomBytes(12));
        const recover = seal(master, recoveryKey, Crypto.getRandomBytes(12));
        const values = {
          encryptedMasterKey: wrap.ciphertext, keyDerivationSalt: salt, masterKeyIV: wrap.iv,
          encryptedMasterKeyRecovery: recover.ciphertext, recoveryKeyIV: recover.iv,
        };
        await request('/crypto/init-keys', 'POST', { userId, ...values });
        setMetadata({ exists: true, ...values }); setKey(master); setRecovery(code);
      }
      setPassphrase(''); setEncrypt(true); setRecoveryMode(false);
    }, setKeyError);
  }

  async function attach() {
    await run(async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        multiple: true, type: ['image/*', 'application/pdf', 'text/*'], copyToCacheDirectory: true,
      });
      if (picked.canceled) return;
      const chosen = picked.assets.map(asset => ({ asset, file: new File(asset.uri) }));
      const total = files.reduce((sum, file) => sum + file.data.length * 0.75, 0) +
        chosen.reduce((sum, item) => sum + (item.asset.size || item.file.size || 0), 0);
      if (total > attachmentLimit) throw new Error('Attachments must total 12 MB or less.');
      const next = await Promise.all(chosen.map(async ({ asset, file }): Promise<Attachment> => ({
        fileName: asset.name, mimeType: asset.mimeType || file.type || 'application/octet-stream', data: await file.base64(),
      })));
      setFiles([...files, ...next]);
    });
  }

  function markReply(reply: Reply, text: string) {
    setMessages(previous => [...previous, {
      messageId: reply.messageId || Date.now(), userMessage: text, assistantResponse: reply.response,
    }]);
    if (reply.conversationId && reply.conversationId !== conversation) setConversation(reply.conversationId);
  }

  async function submit() {
    const text = question.trim() || (files.length ? 'Please analyze the attached file.' : '');
    if (!text || busy || unsaved) return;
    setError('');
    if (!demo && !await aiConsent()) return;
    if (demo) {
      setQuestion(''); setMessages(previous => [...previous, {
        messageId: Date.now(), userMessage: text,
        assistantResponse: exampleReply(text),
      }]);
      onReply();
      return;
    }
    const currentCharts = charts.filter(chart => selected.includes(chart.event_id));
    const progressedIds = progressed.filter(id => currentCharts.some(chart => chart.event_id === id));
    const transitRange = includeTransits ? { start, end } : null;
    if (transitRange && (!parts(start) || !parts(end) || start > end)) {
      setError('Enter a valid start and end date for transits.'); setPage('context'); return;
    }
    const encryptedHistory = messages.some(message => message.isEncrypted);
    const encrypted = !single && (encrypt || encryptedHistory);
    if (encrypted && !key) {
      setPage('privacy');
      setKeyError('Unlock chat encryption to continue.');
      return;
    }
    const history = single ? [] : messages.slice(-12).map(message => readMessage(message, key))
      .filter(message => message.userMessage || message.assistantResponse)
      .map(({ userMessage, assistantResponse }) => ({ userMessage, assistantResponse }));
    // Only the model sees the comparison reading; the saved message stays just the user's question.
    const comparison = askBanner && !single && !conversation && history.length === 0
      ? ['Comparison reading the user is asking about (' + askBanner.labelA + ' and ' + askBanner.labelB + '):\n' + askBanner.context] : [];
    const context = [...comparison, ...history.map(message => 'User: ' + message.userMessage + '\nPythia: ' + message.assistantResponse)];
    const query = {
      userId, userMessage: text, userQuestion: text, chartData: JSON.stringify(currentCharts),
      finalUserMessage: [...context, 'User: ' + text].join('\n----\n'), chatHistoryContext: history,
      progressed: progressedIds.length > 0, progressedEventIds: progressedIds,
      progressedTimezones: Object.fromEntries(progressedIds.filter(id => zones[id]?.trim()).map(id => [id, zones[id].trim()])),
      transitRange, files: files.map(({ data, mimeType }) => ({ data, mimeType })),
      ...(!single && { conversationId: conversation, saveToHistory: !encrypted }),
    };
    setPendingQuestion(text);
    await run(async () => {
      try {
        if (single && transitRange) {
          const tables: string[] = [];
          let more = true;
          let offset = 0;
          while (more) {
            const slice: { table: string; returnedDays: number; hasMore: boolean } = await request(
              '/transit-range', 'POST', { userId, ...transitRange, limit: 365, offset },
            );
            tables.push(slice.table);
            if (slice.hasMore && slice.returnedDays <= 0) throw new Error('Pythia could not calculate the full transit range.');
            offset += slice.returnedDays;
            more = slice.hasMore;
          }
          query.userQuestion += '\n\nTransit positions at noon UT (' + start + ' to ' + end + '):\n' + tables.join('\n');
        }
        const reply = await request<Reply>(single ? '/query' : '/chat', 'POST', query);
        if (!reply.response) throw new Error('Pythia returned an empty reply.');
        setQuestion(''); setFiles([]);
        if (single) { setAnswer(reply.response); return; }
        if (encrypted && key) {
          const user = sealText(text, key, Crypto.getRandomBytes(12));
          const assistant = sealText(reply.response, key, Crypto.getRandomBytes(12));
          const saveBody = {
            userId, conversationId: reply.conversationId || conversation, conversationTitle: 'Encrypted chat',
            userMessageEncrypted: user.ciphertext, assistantResponseEncrypted: assistant.ciphertext,
            encryptionIVUser: user.iv, encryptionIVAssistant: assistant.iv,
            eventIdsUsed: currentCharts.map(chart => chart.event_id),
            queryMetadata: { transitRange, progressed: query.progressed, progressedEventIds: progressedIds, progressedTimezones: query.progressedTimezones },
          };
          try {
            const saved = await request<Reply>('/chat/save-encrypted', 'POST', saveBody);
            markReply({ ...reply, ...saved, response: reply.response }, text);
          } catch {
            setUnsaved(saveBody);
            setMessages(previous => [...previous, { messageId: Date.now(), userMessage: text, assistantResponse: reply.response }]);
            setError('The reply arrived, but encrypted history could not be saved.');
          }
        } else markReply(reply, text);
        await loadSessions();
      } finally { setPendingQuestion(''); onReply(); }
    });
  }

  const displayMessages = messages.map(message => readMessage(message, key));
  const controlsDisabled = busy || !!unsaved;

  return <>
    <Text accessibilityRole="header" style={shared.title}>{page === 'history' ? 'Conversations' : page === 'context' ? 'Chart context' : page === 'privacy' ? 'Chat encryption' : 'Ask Pythia'}</Text>
    {page ? <View style={shared.row}><Button label="‹ Back to chat" kind="ghost" disabled={busy} onPress={() => setPage(null)} /></View> : null}
    {page === 'history' ? <>
      <Button label="＋ New chat" onPress={() => startChat(null)} disabled={controlsDisabled} />
      <ErrorNotice>{historyError}</ErrorNotice>
      {!!historyError && <Button label="Retry" kind="secondary" disabled={busy} onPress={() => void loadSessions()} />}
      {!sessions.length && !historyError && <Text style={shared.muted}>Your saved conversations will appear here.</Text>}
      {sessions.map(item => <Button key={item.conversationId} label={item.title} kind="secondary"
        disabled={controlsDisabled} onPress={() => startChat(item.conversationId)} />)}
      {!!conversation && <Button label="Clear current chat" kind="danger" disabled={controlsDisabled} onPress={clear} />}
    </> : page === 'context' ? <>
      <Text style={shared.muted}>Select one chart for a personal reading or multiple charts to ask about synastry or composites.</Text>
      {!charts.length && <Text style={shared.detail}>Add a saved chart from the Charts tab.</Text>}
      {charts.map(chart => {
        const id = chart.event_id;
        const included = selected.includes(id);
        const includeProgressed = progressed.includes(id);
        return <View style={shared.panel} key={id}>
          <View style={shared.spread}>
            <Text style={[shared.body, { flexShrink: 1 }]}>{chart.label}</Text>
            <Switch value={included} accessibilityLabel={'Use ' + chart.label} onValueChange={value => {
              setSelected(prev => value ? [...prev, id] : prev.filter(item => item !== id));
            }} />
          </View>
          {included && <View style={shared.spread}>
            <Text style={shared.detail}>Include progressed chart</Text>
            <Switch accessibilityLabel={'Include progressed chart for ' + chart.label} value={includeProgressed}
              onValueChange={value => setProgressed(prev => value ? [...prev, id] : prev.filter(item => item !== id))} />
          </View>}
          {included && includeProgressed && <Field label="Progressed time zone (optional)" placeholder="Europe/Paris"
            value={zones[id] || ''} autoCapitalize="none" onChangeText={value => setZones(prev => ({ ...prev, [id]: value }))} />}
        </View>;
      })}
      <View style={shared.panel}>
        <View style={shared.spread}>
          <Text style={shared.body}>Include transits</Text>
          <Switch accessibilityLabel="Include transits" value={includeTransits} onValueChange={setIncludeTransits} />
        </View>
        {includeTransits && <>
          <Field label="Start date" maxLength={10} placeholder="YYYY-MM-DD" value={start} onChangeText={setStart} />
          <Field label="End date" maxLength={10} placeholder="YYYY-MM-DD" value={end} onChangeText={setEnd} />
        </>}
      </View>
      <ErrorNotice>{error}</ErrorNotice>
      <Button label="Done" onPress={() => setPage(null)} />
    </> : page === 'privacy' ? <>
      <Text style={shared.muted}>Encrypt saved messages on this device. Pythia processes the question and relevant context to generate a reply.</Text>
      <ErrorNotice>{keyError}</ErrorNotice>
      {!metadata ? <Button label="Check encryption status" busy={busy} onPress={() => void loadKeys()} />
      : key ? <View style={shared.panel}>
        <View style={shared.spread}>
          <Text style={[shared.body, { flexShrink: 1 }]}>Encrypt saved conversations</Text>
          <Switch accessibilityLabel="Encrypt saved conversations" value={encrypt} onValueChange={setEncrypt} />
        </View>
        {recovery ? <>
          <Text style={shared.muted}>Save this recovery key somewhere private.</Text>
          <Text selectable style={shared.body}>{recovery}</Text>
          <Button kind="secondary" label="Share recovery key" onPress={() => void Share.share({ message: recovery }).catch(failure => setKeyError(describe(failure)))} />
          <Button kind="secondary" label="I’ve saved it" onPress={() => setRecovery('')} />
        </> : <Button kind="secondary" label="Lock encryption" onPress={() => setKey(null)} />}
      </View> : <View style={shared.panel}>
        <Field label={recoveryMode ? 'Recovery key' : metadata.exists ? 'Encryption passphrase' : 'Choose an encryption passphrase'}
          value={passphrase} onChangeText={setPassphrase} secureTextEntry autoCapitalize="none" editable={!busy} />
        <Button label={metadata.exists ? 'Unlock' : 'Set up encryption'} busy={busy} disabled={!passphrase.trim()} onPress={() => void unlock()} />
        {metadata.exists && metadata.encryptedMasterKeyRecovery && <Button kind="ghost" disabled={busy}
          label={recoveryMode ? 'Use passphrase' : 'Use recovery key'} onPress={() => { setPassphrase(''); setRecoveryMode(!recoveryMode); }} />}
      </View>}
    </> : <>
      {!demo && <View style={shared.row}>
        <Button label="Conversations" kind="secondary" disabled={controlsDisabled} onPress={() => setPage('history')} />
        <Button label="＋ New" kind="secondary" disabled={controlsDisabled || !sessionsReady} onPress={() => startChat(null)} />
      </View>}
      {!displayMessages.length && !answer && !pendingQuestion && <View style={shared.panel}>
        <Text style={shared.heading}>{demo ? 'Try a sample question' : 'What are you curious about?'}</Text>
        {prompts.map(prompt => <Button key={prompt} label={prompt} kind="secondary" disabled={busy} onPress={() => setQuestion(prompt)} />)}
      </View>}
      <ErrorNotice>{historyError}</ErrorNotice>
      {!single && offset > 0 && <Button label="Load earlier messages" kind="secondary" disabled={controlsDisabled} onPress={() => void older()} />}
      {!single && displayMessages.map(message => <View key={message.messageId} style={shared.stack}>
        <View style={[shared.panel, { alignSelf: 'flex-end', maxWidth: '90%', backgroundColor: color.raised }]}>
          <Text selectable style={shared.body}>{message.userMessage || 'Encrypted message'}</Text>
        </View>
        <View style={shared.panel}>
          <Text style={shared.label}>PYTHIA</Text>
          <Response text={message.assistantResponse || 'Unlock encryption to read this reply.'} onDate={onDate} />
        </View>
      </View>)}
      {!!answer && single && <View style={shared.panel}><Text style={shared.label}>PYTHIA</Text><Response text={answer} onDate={onDate} /></View>}
      {!!pendingQuestion && <View style={shared.panel}>
        <Text style={shared.body}>{pendingQuestion}</Text><Text accessibilityLiveRegion="polite" style={shared.muted}>Pythia is preparing a reply…</Text>
      </View>}
      {!!askBanner && !conversation && <View style={[shared.panel, { backgroundColor: color.raised }]}>
        <Text style={shared.body}>New chat about your comparison: {askBanner.labelA} ✦ {askBanner.labelB}.{askBanner.eventIds.length ? ' Their charts are selected.' : ''} Type your question and Pythia will answer with the reading in mind.</Text>
        <Button label="Dismiss" kind="ghost" onPress={() => setAskBanner(null)} />
      </View>}
      <View style={[shared.panel, { backgroundColor: color.raised }]}>
        {!demo && <View style={shared.row}>
          <Button label={selected.length ? 'Chart context (' + selected.length + ')' : 'Chart context'} kind="secondary" disabled={busy} onPress={() => setPage('context')} />
          <Button label={encrypt ? 'Encryption on' : 'Encryption'} kind="secondary" disabled={busy} onPress={() => setPage('privacy')} />
        </View>}
        {!demo && <View style={shared.spread}>
          <Text style={shared.detail}>One-time answer</Text>
          <Switch accessibilityLabel="One-time answer" value={single} disabled={controlsDisabled} onValueChange={value => { setError(''); setSingle(value); }} />
        </View>}
        <Field label="Your question" placeholder="Ask an astrology question…" multiline value={question} onChangeText={setQuestion}
          editable={!controlsDisabled} style={{ minHeight: 65, textAlignVertical: 'top' }} />
        {files.map((file, i) => <Button label={'Remove ' + file.fileName} key={i} kind="secondary" disabled={busy}
          onPress={() => setFiles(prev => prev.filter((_, n) => n !== i))} />)}
        <View style={shared.spread}>
          {!demo && <Button label="Attach file" kind="secondary" disabled={controlsDisabled} onPress={() => void attach()} />}
          <Button label="Ask Pythia ↑" busy={!!pendingQuestion} onPress={() => void submit()}
            disabled={controlsDisabled || (!question.trim() && !files.length) || (!demo && !single && (!historyReady || !sessionsReady || !metadata))} />
        </View>
        {!demo && !metadata && <Text style={shared.detail}>{keyError || 'Checking chat encryption settings…'}</Text>}
        {!historyReady && !single && !historyError && <Text style={shared.detail}>Loading conversation…</Text>}
        {!historyReady && !!historyError && <Button label="Retry conversation" kind="secondary" onPress={() => setHistoryVersion(value => value + 1)} />}
        <ErrorNotice>{error}</ErrorNotice>
        {unsaved && <Button label="Save encrypted reply again" kind="secondary" busy={busy} onPress={() => void run(async () => {
          if (unsaved.conversationId) {
            const first = await fetchPage(unsaved.conversationId, 0);
            const at = Math.max(0, first.total - size);
            const latest = at ? await fetchPage(unsaved.conversationId, at) : first;
            if (latest.messages.some(message => message.userMessageEncrypted === unsaved.userMessageEncrypted &&
              message.assistantResponseEncrypted === unsaved.assistantResponseEncrypted)) {
              setUnsaved(null);
              setConversation(unsaved.conversationId);
              setHistoryVersion(value => value + 1);
              await loadSessions();
              return;
            }
          }
          const saved = await request<Reply>('/chat/save-encrypted', 'POST', unsaved);
          setUnsaved(null);
          if (saved.conversationId && saved.conversationId !== conversation) setConversation(saved.conversationId);
          setHistoryVersion(value => value + 1);
          await loadSessions();
        })} />}
      </View>
    </>}
  </>;
}

function exampleReply(question: string) {
  const topic = question.toLowerCase();
  if (topic.includes('transit')) return 'Sample reply\n\nA **transit** compares a planet’s position on a given date with the positions in a birth chart. Astrologers look at the angles between them to interpret which themes may be active at that time.';
  if (topic.includes('synastry')) return 'Sample reply\n\n**Synastry** compares two birth charts. Astrologers look at how one person’s planets aspect the other’s and which houses they fall into. A composite chart instead uses the midpoints between the two charts to describe the relationship itself.';
  if (topic.includes('rising') || topic.includes('ascendant')) return 'Sample reply\n\nYour **rising sign** is the zodiac sign on the eastern horizon at birth. It sets the Ascendant and helps orient the houses. A reliable birth time matters because the Ascendant moves throughout the day.';
  return 'This sample includes three example topics. Try asking about rising signs, transits, or synastry. Sign in to ask your own astrology questions.';
}

function Response({ text, onDate }: { text: string; onDate: (date: string) => void }) {
  const lines = text.split(/\r?\n/);
  return <View style={{ gap: 6 }}>
    {lines.map((line, index) => {
      if (!line.trim() || /^\x60{3}/.test(line.trim())) return null;
      const heading = /^#{1,6}\s/.test(line);
      const content = line.replace(/^#{1,6}\s+/, '').replace(/^\s*[-*]\s+/, '• ');
      const tokens = content.split(/(\*\*[^*]+\*\*|\b\d{4}-\d{2}-\d{2}\b)/);
      return <Text selectable key={index} style={heading ? shared.heading : shared.body}>
        {tokens.map((token, i) => token.startsWith('**')
          ? <Text key={i} style={{ fontWeight: '700' }}>{token.slice(2, -2)}</Text>
          : parts(token) ? <Text key={i} accessibilityRole="link" style={{ color: color.violet, textDecorationLine: 'underline' }}
            onPress={() => onDate(token)}>{token}</Text> : <Fragment key={i}>{token}</Fragment>)}
      </Text>;
    })}
  </View>;
}
