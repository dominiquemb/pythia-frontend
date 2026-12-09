import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { describe, request, type Chart, type ChartInput, type SavedChart } from './api';
import { localDate, pad, parts, stepDate, validTime } from './dates';
import { Button, color, ErrorNotice, Field, shared } from './theme';
import { ChartDetails } from './Wheel';

export function SavedCharts({ charts, userId, onSaved, demo, loading, loadError }: {
  charts: SavedChart[]; userId: string; onSaved: () => Promise<void>; demo: boolean; loading: boolean; loadError: string;
}) {
  const [detail, setDetail] = useState<number | null>(null);
  const [editor, setEditor] = useState<'new' | SavedChart | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selected = charts.find(c => c.event_id === detail);

  function remove(chart: SavedChart) {
    Alert.alert('Delete chart?', 'Remove “' + chart.label + '” from your saved charts?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        setBusy(true); setError('');
        try {
          await request('/astro-event/' + chart.event_id, 'DELETE');
          setDetail(null);
          await onSaved();
        } catch (failure) { setError(describe(failure)); }
        finally { setBusy(false); }
      } },
    ]);
  }

  return <>
    <Text accessibilityRole="header" style={shared.title}>{selected && !editor ? selected.label : 'Your charts'}</Text>
    {editor ? <ChartEditor key={editor === 'new' ? 'new' : editor.event_id}
      event={editor === 'new' ? undefined : editor} userId={userId} onCancel={() => setEditor(null)}
      onSaved={async () => { setEditor(null); await onSaved(); }} />
    : selected ? <>
      <Text style={shared.muted}>{selected.event_data.meta?.location || selected.event_data.meta?.inputs?.location || ''}</Text>
      <View style={shared.row}>
        <Button label="‹ All charts" kind="secondary" onPress={() => setDetail(null)} disabled={busy} />
        {!demo && <Button label="Edit chart" kind="secondary" onPress={() => setEditor(selected)} disabled={busy} />}
        {!demo && <Button label="Delete" kind="danger" onPress={() => remove(selected)} disabled={busy} />}
      </View>
      <ErrorNotice>{error}</ErrorNotice>
      <ChartDetails chart={selected.event_data} />
    </> : <>
      <Text style={shared.muted}>Save birth or event charts to use in your conversations.</Text>
      {!demo && <Button label="＋ Add a chart" onPress={() => setEditor('new')} />}
      <ErrorNotice>{loadError}</ErrorNotice>
      {!!loadError && <Button label="Retry loading charts" kind="secondary" onPress={() => void onSaved()} />}
      {loading && <Text style={shared.muted}>Loading charts…</Text>}
      {!loading && !loadError && !charts.length && <Text style={shared.muted}>Your saved charts will appear here.</Text>}
      {charts.map(chart => <View key={chart.event_id} style={shared.panel}>
        <Text style={shared.heading}>{chart.label}</Text>
        <Text style={shared.detail}>{chart.event_data.meta?.location || chart.event_data.meta?.inputs?.location || 'Saved chart'}</Text>
        <Button label="View chart" kind="secondary" onPress={() => setDetail(chart.event_id)} />
      </View>)}
    </>}
  </>;
}

function ChartEditor({ event, userId, onCancel, onSaved }: {
  event?: SavedChart; userId: string; onCancel: () => void; onSaved: () => Promise<void>;
}) {
  const input = event?.event_data.meta?.inputs;
  const [label, setLabel] = useState(event?.label ?? '');
  const [date, setDate] = useState(input ? String(input.year).padStart(4, '0') + '-' + pad(input.month) + '-' + pad(input.day) : '');
  const [time, setTime] = useState(input?.time || '');
  const [location, setLocation] = useState(input?.location || '');
  const [unknownTime, setUnknownTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save() {
    if (busy) return;
    const day = parts(date);
    if (!day || (!unknownTime && !validTime(time)) || !label.trim() || !location.trim()) {
      setError('Enter a chart name, a valid date, a 24-hour time or select unknown time, and a location.');
      return;
    }
    setBusy(true); setError('');
    try {
      await request(event ? '/astro-event/' + event.event_id : '/natal-chart', event ? 'PUT' : 'POST',
        { ...day, label: label.trim(), time: unknownTime ? '12:00' : time, location: location.trim(),
          userId, houseSystem: event?.event_data.houses?.system || 'P' });
      await onSaved();
    } catch (failure) { setError(describe(failure)); }
    finally { setBusy(false); }
  }

  return <View style={shared.panel}>
    <Text style={shared.heading}>{event ? 'Edit chart' : 'New chart'}</Text>
    <Field label="Chart name" value={label} onChangeText={setLabel} placeholder="e.g. My birth chart" editable={!busy} />
    <Field label="Local date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" maxLength={10} editable={!busy} />
    <Field label="Local time" value={time} onChangeText={setTime} placeholder="HH:MM in 24-hour time" maxLength={5} editable={!busy && !unknownTime} />
    <View style={shared.spread}>
      <Text style={[shared.muted, { flexShrink: 1 }]}>Unknown time (use noon)</Text>
      <Switch accessibilityLabel="Unknown time (use noon)" value={unknownTime} onValueChange={setUnknownTime} disabled={busy} />
    </View>
    <Field label="City and country" value={location} onChangeText={setLocation} placeholder="e.g. Paris, France" editable={!busy} />
    <ErrorNotice>{error}</ErrorNotice>
    <Button label="Save chart" busy={busy} onPress={() => void save()} />
    <Button label="Cancel" kind="ghost" disabled={busy} onPress={onCancel} />
  </View>;
}

const systems = [{ id: 'P', name: 'Placidus' }, { id: 'W', name: 'Whole sign' }, { id: 'E', name: 'Equal' }];

export function Sky({ userId, demo, sample, initialDate }: { userId: string; demo: boolean; sample: Chart; initialDate?: string }) {
  const [date, setDate] = useState(initialDate || localDate());
  const [time, setTime] = useState('12:00');
  const [location, setLocation] = useState('');
  const [houseSystem, setHouseSystem] = useState('P');
  const [result, setResult] = useState<{ chart: Chart; label: string } | null>(demo ? { chart: sample, label: 'Sample planetary positions' } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function calculate(chosenDate = date) {
    const day = parts(chosenDate);
    if (!day || !validTime(time) || !location.trim()) {
      setError('Enter a valid date, a 24-hour local time, and a city.');
      return;
    }
    setBusy(true); setError('');
    try {
      const input: ChartInput = { ...day, time, location: location.trim(), houseSystem };
      const chart = await request<Chart>('/ephemeris', 'POST', { ...input, userId });
      setResult({ chart, label: chosenDate + ' · ' + (chart.meta?.location || input.location) });
    } catch (failure) { setError(describe(failure)); }
    finally { setBusy(false); }
  }

  function jump(delta: number) {
    const next = stepDate(date, delta);
    setDate(next);
    if (result && location.trim()) void calculate(next);
  }

  return <>
    <Text accessibilityRole="header" style={shared.title}>The sky</Text>
    {demo ? <Text style={shared.muted}>Explore the sample wheel. Sign in to calculate positions for a date and location.</Text>
    : <View style={shared.panel}>
      <Field label="Local date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" maxLength={10} editable={!busy} />
      <View style={shared.row}>
        <Button label="‹ Previous day" kind="secondary" disabled={busy} onPress={() => jump(-1)} />
        <Button label="Next day ›" kind="secondary" disabled={busy} onPress={() => jump(1)} />
      </View>
      <Field label="Local time" value={time} onChangeText={setTime} placeholder="HH:MM" maxLength={5} editable={!busy} />
      <Field label="City and country" value={location} onChangeText={setLocation} placeholder="e.g. Paris, France" editable={!busy} />
      <Text style={shared.detail}>House system</Text>
      <View style={shared.row}>
        {systems.map(({ id, name }) => <Button key={id} label={name} kind="secondary" selected={houseSystem === id} disabled={busy} onPress={() => setHouseSystem(id)} />)}
      </View>
      <ErrorNotice>{error}</ErrorNotice>
      <Button label="Calculate chart" busy={busy} onPress={() => void calculate()} />
    </View>}
    {result && <><Text style={shared.label}>{result.label}</Text><ChartDetails chart={result.chart} /></>}
  </>;
}
