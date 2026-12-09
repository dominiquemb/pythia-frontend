import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, FlatList, Modal, Pressable, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { describe, request, siteUrl, type SavedChart } from './api';
import { ComparisonWheel } from './Wheel';
import { aspectKey, aspectLabel, citeReading, interAspects, type AspectReference, type SynastryChart, type WheelAspect } from './synastryAspects';
import { sampleComparison } from './demo';
import { Button, color, ErrorNotice, shared } from './theme';

const focuses = [
  { id: 'general', label: 'Any relationship' }, { id: 'romantic', label: 'Romantic' },
  { id: 'friendship', label: 'Friendship' }, { id: 'work', label: 'Work' }, { id: 'family', label: 'Family' },
];
type Choice = { id: string; label: string; detail?: string };
type Profile = { userId: string; displayName: string; chart?: SynastryChart };
export type Comparison = {
  id: number;
  labelA: string;
  labelB: string;
  subjectA: string;
  subjectB: string;
  relationship: string;
  summary: string;
  createdAt: string;
  pros?: string[];
  cons?: string[];
  aspects?: AspectReference[];
  readingSource?: "library" | "ai";
  shareToken?: string | null;
};

function subject(key: string) {
  const [type, id] = key.split(':');
  return { type, id };
}

export function Compare({ charts, demo, loading, loadError, onOpenCharts, onAskAI }: {
  charts: SavedChart[]; demo: boolean; loading: boolean; loadError: string; onOpenCharts: () => void;
  onAskAI: (comparison: Comparison) => void;
}) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [focus, setFocus] = useState('general');
  const [useAI, setUseAI] = useState(false);
  const [people, setPeople] = useState<Profile[]>([]);
  const [history, setHistory] = useState<Comparison[]>([]);
  const [reading, setReading] = useState<Comparison | null>(null);
  const [chooser, setChooser] = useState<'a' | 'b' | 'focus'>();
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<number>();
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [listLoading, setListLoading] = useState(!demo);
  const [reload, setReload] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(true);
  const scroll = useRef<ScrollView>(null);
  const readingOffset = useRef<number | null>(null);
  const jumpToReading = useRef(false);

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); }).catch(() => undefined);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (demo) return;
    let active = true;
    setListLoading(true); setListError('');
    void Promise.allSettled([request<Profile[]>('/profiles'), request<Comparison[]>('/synastry')]).then(([profiles, saved]) => {
      if (!active) return;
      if (profiles.status === 'fulfilled') setPeople(profiles.value);
      if (saved.status === 'fulfilled') setHistory(saved.value);
      if (profiles.status === 'rejected' || saved.status === 'rejected') {
        setListError("Some comparison data couldn't load. Try refreshing.");
      }
      setListLoading(false);
    });
    return () => { active = false; };
  }, [demo, reload]);

  const choices = [
    ...charts.map(chart => ({ id: 'event:' + chart.event_id, label: chart.label, detail: 'Saved chart' })),
    ...people.map(person => ({ id: 'user:' + person.userId, label: person.displayName, detail: 'Public profile' })),
  ];
  const first = choices.find(item => item.id === a) ?? choices.find(item => item.id !== b);
  const second = choices.find(item => item.id === b) ?? choices.find(item => item.id !== first?.id);
  const focusLabel = focuses.find(item => item.id === focus)?.label ?? focus;

  function openReading(result: Comparison) {
    if (reading?.id === result.id && readingOffset.current !== null) {
      scroll.current?.scrollTo({ y: readingOffset.current, animated: !reduceMotion });
    } else {
      jumpToReading.current = true;
      readingOffset.current = null;
    }
    setReading(result);
  }

  async function compare() {
    if (busy) return;
    if (demo) { openReading(sampleComparison); return; }
    if (!first || !second || first.id === second.id) return;
    setBusy(true); setError('');
    try {
      const result = await request<Comparison>('/synastry', 'POST', { a: subject(first.id), b: subject(second.id), relationship: focus, useAI });
      setHistory(current => [result, ...current]);
      openReading(result);
    } catch (failure) { setError(describe(failure)); }
    finally { setBusy(false); }
  }

  function deleteReading(id: number) {
    Alert.alert('Delete comparison?', 'The saved reading and its public link will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setRemoving(id); setError('');
        try {
          await request('/synastry/' + id, 'DELETE');
          setHistory(current => current.filter(item => item.id !== id));
          setReading(current => current?.id === id ? null : current);
        } catch (failure) {
          Alert.alert("Couldn't delete comparison", describe(failure));
        } finally { setRemoving(undefined); }
      } },
    ]);
  }

  function updateShareToken(id: number, shareToken: string | null) {
    setReading(current => current?.id === id ? { ...current, shareToken } : current);
    setHistory(current => current.map(item => item.id === id ? { ...item, shareToken } : item));
  }

  return <ScrollView ref={scroll} contentContainerStyle={styles.content}>
    <Text accessibilityRole="header" style={shared.title}>Compare charts</Text>
    <View style={shared.panel}>
      {demo ? <Text style={shared.body}>{sampleComparison.labelA} ✦ {sampleComparison.labelB}</Text> : <>
        <Text style={shared.muted}>Choose two saved charts or public Pythia profiles.</Text>
        <ChoiceButton title="First chart" value={first?.label} onPress={() => setChooser('a')} disabled={busy || !choices.length} />
        <ChoiceButton title="Second chart" value={second?.label} onPress={() => setChooser('b')} disabled={busy || choices.length < 2} />
        <ChoiceButton title="Focus" value={focusLabel} onPress={() => setChooser('focus')} disabled={busy} />
        {(!loading && !listLoading && choices.length < 2) && <Button label="Go to saved charts" kind="secondary" onPress={onOpenCharts} />}
        {(loading || listLoading) && <ActivityIndicator color={color.violet} />}
        <ErrorNotice>{loadError || listError}</ErrorNotice>
        {!!listError && <Button label="Refresh comparisons" kind="secondary" onPress={() => setReload(value => value + 1)} />}
        <View style={shared.spread}>
          <Text style={shared.body}>Use AI</Text>
          <Switch accessibilityLabel="Use AI" accessibilityHint="Uses one question from your daily AI allowance"
            value={useAI} disabled={busy} onValueChange={setUseAI} trackColor={{ true: color.violet }} />
        </View>
        <Text style={shared.detail}>{useAI
          ? 'Sends both charts to Google Gemini and uses one question from your daily AI allowance.'
          : 'Pythia builds the reading from its interpretation library and the aspects between these charts.'}</Text>
      </>}
      <Button label={demo ? 'Open sample comparison' : busy ? 'Comparing…' : 'Compare'} busy={busy}
        disabled={!demo && (!first || !second || first.id === second.id || listLoading || removing !== undefined)} onPress={() => void compare()} />
      <ErrorNotice>{error}</ErrorNotice>
    </View>

    {reading && <View key={reading.id} onLayout={event => {
      const y = event.nativeEvent.layout.y;
      readingOffset.current = y;
      if (jumpToReading.current) {
        jumpToReading.current = false;
        scroll.current?.scrollTo({ y, animated: !reduceMotion });
      }
    }}>
      <Reading comparison={reading} charts={charts} demo={demo} onAskAI={onAskAI} onShareToken={token => updateShareToken(reading.id, token)}
        onChartPress={offset => scroll.current?.scrollTo({ y: (readingOffset.current ?? 0) + offset, animated: !reduceMotion })} />
    </View>}

    {!!history.length && <View style={shared.panel}>
      <Text accessibilityRole="header" style={shared.heading}>Saved comparisons</Text>
      {history.map(item => <View key={item.id} style={styles.historyRow}>
        <Pressable accessibilityRole="button" onPress={() => openReading(item)} disabled={busy} style={styles.historyItem}>
          <Text style={shared.body}>{item.labelA} ✦ {item.labelB}</Text>
          <Text style={shared.detail}>{focuses.find(option => option.id === item.relationship)?.label ?? item.relationship} · {item.readingSource === 'library' ? 'Library reading' : 'AI reading'}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={'Delete comparison of ' + item.labelA + ' and ' + item.labelB}
          hitSlop={6} disabled={busy || removing !== undefined} style={styles.remove} onPress={() => deleteReading(item.id)}>
          <Text style={{ color: color.red }}>Delete</Text>
        </Pressable>
      </View>)}
    </View>}

    {chooser && <Chooser title={chooser === 'focus' ? 'Focus' : chooser === 'a' ? 'First chart' : 'Second chart'}
      options={chooser === 'focus' ? focuses : choices.filter(item => item.id !== (chooser === 'a' ? second?.id : first?.id))}
      selected={chooser === 'focus' ? focus : chooser === 'a' ? first?.id : second?.id}
      close={() => setChooser(undefined)} choose={id => {
        if (chooser === 'a') setA(id);
        else if (chooser === 'b') setB(id);
        else setFocus(id);
        setChooser(undefined);
      }} />}
  </ScrollView>;
}

function ChoiceButton({ title, value, disabled, onPress }: { title: string; value?: string; disabled?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={title + ', ' + (value || 'Choose a chart')}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={styles.choice}>
    <View style={styles.historyItem}>
      <Text style={shared.label}>{title}</Text>
      <Text style={shared.body}>{value || 'Choose a chart'}</Text>
    </View>
    <Text style={shared.muted} importantForAccessibility="no">⌄</Text>
  </Pressable>;
}

function Chooser({ title, options, selected, close, choose }: {
  title: string; options: Choice[]; selected?: string; close: () => void; choose: (id: string) => void;
}) {
  return <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
    <SafeAreaView style={styles.modal}>
      <View style={shared.spread}>
        <Text accessibilityRole="header" style={shared.heading}>{title}</Text>
        <Button label="Close" kind="ghost" onPress={close} />
      </View>
      <FlatList data={options} keyExtractor={item => item.id} renderItem={({ item }) =>
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: item.id === selected }} onPress={() => choose(item.id)} style={styles.choice}>
          <View style={styles.historyItem}>
            <Text style={shared.body}>{item.label}</Text>
            {item.detail && <Text style={shared.detail}>{item.detail}</Text>}
          </View>
          {item.id === selected && <Text style={shared.label} importantForAccessibility="no">✓</Text>}
        </Pressable>} />
    </SafeAreaView>
  </Modal>;
}

function Reading({ comparison, charts, demo, onAskAI, onShareToken, onChartPress }: {
  comparison: Comparison; charts: SavedChart[]; demo: boolean; onAskAI: (comparison: Comparison) => void;
  onShareToken: (token: string | null) => void; onChartPress: (offset: number) => void;
}) {
  const { labelA, labelB, subjectA, subjectB } = comparison;
  const [publicCharts, setPublicCharts] = useState<Record<string, SynastryChart>>({});
  const [chartError, setChartError] = useState('');
  const [retry, setRetry] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string>();
  const chartOffset = useRef(0);

  useEffect(() => {
    const keys = [subjectA, subjectB].filter(key => key?.startsWith('user:'));
    if (!keys.length) return;
    let active = true;
    setChartError('');
    void Promise.all(keys.map(async key => {
      const profile = await request<Profile>('/profiles/' + encodeURIComponent(subject(key).id));
      if (!profile.chart?.positions) throw new Error('Chart positions are unavailable.');
      return [key, profile.chart] as const;
    })).then(entries => {
      if (active) setPublicCharts(Object.fromEntries(entries));
    }).catch(() => {
      if (active) setChartError("One of the charts couldn't be loaded.");
    });
    return () => { active = false; };
  }, [subjectA, subjectB, retry]);

  function getChart(key: string) {
    return key?.startsWith('user:') ? publicCharts[key] : charts.find(chart => 'event:' + chart.event_id === key)?.event_data;
  }

  const chartA = getChart(subjectA);
  const chartB = getChart(subjectB);
  const aspects = useMemo(() => chartA?.positions && chartB?.positions ? interAspects(chartA, chartB) : [], [chartA, chartB]);
  const selected = aspects.find(aspect => aspectKey(aspect) === selectedKey);
  const canShowChart = !!(chartA?.positions && chartB?.positions);

  function highlight(aspect: WheelAspect) {
    setSelectedKey(aspectKey(aspect));
    onChartPress(chartOffset.current);
    AccessibilityInfo.announceForAccessibility('Highlighted: ' + aspectLabel(aspect, labelA, labelB));
  }

  function point(value: string, key: number, style: 'heading' | 'body' = 'body', prefix = '') {
    const { text, citations } = citeReading(value, comparison.aspects, aspects, labelA, labelB);
    return <View key={key} style={styles.readingPoint}>
      {!!text && <Text style={shared[style]}>{prefix}{formatInline(text)}</Text>}
      {citations.map(({ reference, aspect }) => {
        const label = aspectLabel(reference, labelA, labelB);
        const id = aspectKey(reference);
        if (!aspect) return <Text key={id} style={shared.detail}>{label}</Text>;
        return <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: selectedKey === id }}
          accessibilityHint="Scrolls to and highlights this aspect on the chart"
          onPress={() => highlight(aspect)} style={({ pressed }) => [styles.citation, selectedKey === id && styles.activeCitation, pressed && styles.pressed]}>
          <Text style={styles.citationText}>{label}</Text>
        </Pressable>;
      })}
    </View>;
  }

  return <View style={shared.stack}>
    <View style={shared.panel}>
      <Text accessibilityRole="header" style={shared.heading}>{labelA} ✦ {labelB}</Text>
      <Text style={shared.detail}>{focuses.find(option => option.id === comparison.relationship)?.label ?? comparison.relationship} · {demo ? 'Sample reading' : comparison.readingSource === 'library' ? 'Library reading' : 'AI reading'}</Text>
      {!!comparison.pros?.length && <View style={shared.stack}>
        <Text accessibilityRole="header" style={shared.heading}>Strengths</Text>
        {comparison.pros.map((value, i) => point(value, i, 'body', '✓  '))}
      </View>}
      {!!comparison.cons?.length && <View style={shared.stack}>
        <Text accessibilityRole="header" style={shared.heading}>Challenges</Text>
        {comparison.cons.map((value, i) => point(value, i, 'body', '•  '))}
      </View>}
      {(comparison.readingSource === 'library' || demo) && <View accessibilityRole="summary" style={styles.note}>
        <Text style={shared.detail}>No AI was used to create this comparison chart or its descriptions. They are built from Pythia’s interpretation library and the calculated aspects between the two charts.</Text>
      </View>}
      <Text accessibilityRole="header" style={shared.heading}>Full reading</Text>
      {comparison.summary.split('\n').map((raw, i) => {
        const line = raw.trim();
        if (!line) return null;
        if (/^#{1,6}\s/.test(line)) return point(line.replace(/^#{1,6}\s+/, ''), i, 'heading');
        if (/^[-*•]\s/.test(line)) return point(line.replace(/^[-*•]\s+/, ''), i, 'body', '•  ');
        return point(line, i);
      })}
      {!demo && <View style={styles.note}>
        <Text style={shared.body}>Have questions about this comparison? Ask the AI.</Text>
        <Button label="Ask AI in a new chat" onPress={() => onAskAI(comparison)} />
      </View>}
      {!demo && <ShareComparison comparison={comparison} onChange={onShareToken} />}
    </View>
    <View style={shared.panel} onLayout={event => { chartOffset.current = event.nativeEvent.layout.y; }}>
      <Text accessibilityRole="header" style={shared.heading}>Synastry chart</Text>
      {selected && <>
        <Text style={shared.body}>{aspectLabel(selected, labelA, labelB)}</Text>
        <Button label="Clear highlight" kind="secondary" onPress={() => setSelectedKey(undefined)} />
      </>}
      {canShowChart ? <ComparisonWheel chartA={chartA} chartB={chartB} labelA={labelA} labelB={labelB} aspects={aspects} selected={selected} />
        : chartError ? <>
          <ErrorNotice>{chartError}</ErrorNotice>
          <Button label="Retry loading chart" kind="secondary" onPress={() => setRetry(value => value + 1)} />
        </> : (!chartA && subjectA?.startsWith('user:')) || (!chartB && subjectB?.startsWith('user:'))
          ? <ActivityIndicator accessibilityLabel="Loading chart" color={color.violet} />
          : <Text style={shared.muted}>Chart positions are unavailable for this comparison.</Text>}
    </View>
  </View>;
}

function formatInline(value: string) {
  return value.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <Text key={i} style={{ fontWeight: '700' }}>{part.slice(2, -2)}</Text>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <Text key={i} style={{ fontStyle: 'italic' }}>{part.slice(1, -1)}</Text>;
    }
    return part;
  });
}

function ShareComparison({ comparison, onChange }: { comparison: Comparison; onChange: (token: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { id, shareToken } = comparison;

  async function share() {
    setBusy(true); setError('');
    try {
      let token = shareToken;
      if (!token) {
        const result = await request<{ shareToken: string }>('/synastry/' + id + '/share', 'POST');
        token = result.shareToken;
        onChange(token);
      }
      await Share.share({ message: siteUrl + '/s/' + encodeURIComponent(token) });
    } catch (failure) { setError(describe(failure)); }
    finally { setBusy(false); }
  }

  function confirmShare() {
    if (shareToken) { void share(); return; }
    Alert.alert('Create a public link?', 'Anyone with the link can see the chart wheel, reading and any profile photos.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Create link', onPress: () => void share() },
    ]);
  }

  function confirmStopSharing() {
    Alert.alert('Stop sharing?', 'The public link will stop working.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stop sharing', style: 'destructive', onPress: async () => {
        setBusy(true); setError('');
        try {
          await request('/synastry/' + id + '/share', 'DELETE');
          onChange(null);
        } catch (failure) { setError(describe(failure)); }
        finally { setBusy(false); }
      } },
    ]);
  }

  return <View style={shared.stack}>
    <View style={shared.row}>
      <Button label={shareToken ? 'Share link' : 'Share comparison'} kind="secondary" busy={busy} onPress={confirmShare} />
      {shareToken && <Button label="Stop sharing" kind="ghost" disabled={busy} onPress={confirmStopSharing} />}
    </View>
    <ErrorNotice>{error}</ErrorNotice>
  </View>;
}

const styles = StyleSheet.create({
  note: { padding: 12, gap: 10, borderRadius: 13, backgroundColor: color.raised, borderWidth: 1, borderColor: color.line },
  content: { alignSelf: 'center', maxWidth: 720, width: '100%', paddingHorizontal: 20, paddingTop: 19, paddingBottom: 22, gap: 14 },
  choice: { ...shared.spread, padding: 12, marginBottom: 2, minHeight: 55, borderRadius: 12, borderWidth: 1, borderColor: color.line, backgroundColor: color.bg },
  modal: { flex: 1, backgroundColor: color.bg, padding: 20, gap: 12 },
  historyRow: { ...shared.spread, paddingTop: 8, borderTopWidth: 1, borderColor: color.line },
  historyItem: { flex: 1, gap: 2, minHeight: 44, justifyContent: 'center' },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  readingPoint: { gap: 6 },
  citation: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', borderRadius: 11,
    borderWidth: 1, borderColor: color.line, backgroundColor: color.raised },
  activeCitation: { borderColor: color.violet },
  pressed: { opacity: 0.7 },
  citationText: { color: color.violet, fontSize: 14, lineHeight: 20, textDecorationLine: 'underline' },
});
