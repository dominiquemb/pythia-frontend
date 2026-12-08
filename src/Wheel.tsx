import { Fragment } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';
import type { Chart } from './api';
import { color, shared } from './theme';

const signs = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
const glyph: Record<string, string> = {
  Sun: '☉', Moon: '☽', Mercury: '☿', Venus: '♀', Mars: '♂', Jupiter: '♃',
  Saturn: '♄', Uranus: '♅', Neptune: '♆', Pluto: '♇', 'North Node': '☊', Chiron: '⚷',
};

function point(degrees: number, radius: number) {
  const angle = (180 - degrees) * Math.PI / 180;
  return { x: 160 + radius * Math.cos(angle), y: 160 + radius * Math.sin(angle) };
}

function ray(degrees: number, inner: number, outer: number) {
  const p = point(degrees, inner);
  const q = point(degrees, outer);
  return { x1: p.x, y1: p.y, x2: q.x, y2: q.y };
}

export function Wheel({ chart, decorative = false }: { chart?: Chart; decorative?: boolean }) {
  const origin = chart?.houses?.ascendant || 0;
  const positions = Object.entries(chart?.positions || {}).filter(([, position]) => Number.isFinite(position.longitude));
  const cusps = chart?.houses?.cusps || [];
  const stars = [[29, 91], [275, 49], [296, 207], [51, 260], [29, 204], [261, 270], [90, 33], [213, 302]];
  return <View style={styles.wheel} accessible={decorative ? false : true} accessibilityLabel={decorative ? undefined : 'Astrology chart wheel. Planet positions are listed below.'}>
    <Svg width="100%" height="100%" viewBox="0 0 320 320">
      <Circle cx="160" cy="160" r="141" fill="#171225" stroke="#483859" />
      {[125, 102, 69].map(r => <Circle key={r} cx="160" cy="160" r={r} fill="none" stroke={r === 125 ? '#8a6f91' : '#443554'} strokeWidth={0.8} />)}
      {Array.from({ length: 72 }, (_, i) =>
        <Line key={i} {...ray(i * 5 - origin, i % 6 === 0 ? 102 : 121, 125)} stroke={i % 6 === 0 ? '#946f94' : '#604d72'} strokeWidth={0.65} />
      )}
      {signs.map((sign, i) => <SvgText key={sign} {...point(i * 30 + 15 - origin, 113)}
        dy={4.5} fill={i % 3 === 0 ? color.gold : color.violet} fontSize={14} textAnchor="middle">{sign + '\uFE0E'}</SvgText>)}
      {cusps.map((cusp, i) => {
        const distance = ((cusps[(i + 1) % cusps.length] - cusp + 360) % 360) / 2;
        return <Fragment key={i}>
          <Line {...ray(cusp - origin, 70, 102)} stroke={i === 0 || i === 9 ? color.gold : '#695674'} strokeWidth={0.75} />
          <SvgText {...point(cusp + distance - origin, 94)} dy={3} fill={color.muted} fontSize={8} textAnchor="middle">{i + 1}</SvgText>
        </Fragment>;
      })}
      {(chart?.aspects || []).map((aspect, i) => {
        const a = chart?.positions?.[aspect.planet1];
        const b = chart?.positions?.[aspect.planet2];
        if (!a || !b) return null;
        const p = point(a.longitude - origin, 68);
        const q = point(b.longitude - origin, 68);
        return <Line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={aspect.color || color.violet} opacity={0.72} strokeWidth={0.8} />;
      })}
      {positions.map(([name, p], i) => <Fragment key={name}>
        <Line {...ray(p.longitude - origin, 67, 73)} stroke={color.gold} strokeWidth={1} />
        <SvgText {...point(p.longitude - origin, 80 + (i % 2) * 9)} dy={4} fill={color.text} fontSize={13}
          textAnchor="middle">{glyph[name] || name.slice(0, 2)}</SvgText>
      </Fragment>)}
      {decorative && <>
        <Circle cx="160" cy="160" r="43" fill="#211831" stroke="#5b476c" strokeDasharray="2,6" />
        <Polygon points="160,119 168,150 200,160 168,169 160,201 151,169 120,160 151,150" fill={color.gold} />
        <Circle cx="160" cy="160" r="6" fill="#211831" />
        {stars.map(([cx, cy], index) => <Circle key={cx + ':' + cy} cx={cx} cy={cy} r={index % 2 ? 1.3 : 2} fill={color.gold} opacity={0.72} />)}
      </>}
    </Svg>
  </View>;
}

export function ChartDetails({ chart }: { chart: Chart }) {
  const positions = Object.entries(chart.positions || {});
  if (!positions.length) return <Text style={shared.muted}>Planet positions are unavailable for this chart.</Text>;
  return <View style={shared.stack}>
    <Wheel chart={chart} />
    <View style={shared.panel}>
      <Text style={shared.heading}>Planet positions</Text>
      {positions.map(([name, p]) => <View key={name} style={styles.position}>
        <Text style={[shared.body, { flex: 1 }]}>{glyph[name] ? glyph[name] + '  ' : ''}{name}</Text>
        <Text style={[shared.detail, { textAlign: 'right', flexShrink: 1 }]}>{p.sign} {p.sign_degrees}°{p.speed !== undefined && p.speed < 0 ? ' ℞' : ''}{p.house ? ' · House ' + p.house : ''}</Text>
      </View>)}
    </View>
    {!!chart.aspects?.length && <View style={shared.panel}>
      <Text style={shared.heading}>Aspects</Text>
      {chart.aspects.map((a, i) => <Text style={shared.muted} key={i}>{a.planet1} {a.aspect} {a.planet2}{Number.isFinite(a.orb) ? ' · ' + a.orb?.toFixed(1) + '°' : ''}</Text>)}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  wheel: { width: '100%', maxWidth: 400, aspectRatio: 1, alignSelf: 'center' },
  position: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: color.line, paddingTop: 9, gap: 10 },
});
