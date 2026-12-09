import type { SavedChart } from './api';
import type { Comparison } from './Compare';

export const sample: SavedChart = {
  event_id: -1,
  label: 'Sample birth chart',
  event_data: {
    meta: { location: 'Paris, France', inputs: { year: 1996, month: 9, day: 14, time: '13:20', location: 'Paris, France' } },
    positions: {
      Sun: { longitude: 172, sign: 'Virgo', sign_degrees: 22, house: 10 },
      Moon: { longitude: 191, sign: 'Libra', sign_degrees: 11, house: 11 },
      Mercury: { longitude: 168, sign: 'Virgo', sign_degrees: 18, house: 10, speed: -1 },
      Venus: { longitude: 132, sign: 'Leo', sign_degrees: 12, house: 9 },
      Mars: { longitude: 114, sign: 'Cancer', sign_degrees: 24, house: 8 },
      Jupiter: { longitude: 281, sign: 'Capricorn', sign_degrees: 11, house: 2 },
      Saturn: { longitude: 11, sign: 'Aries', sign_degrees: 11, house: 5 },
      Neptune: { longitude: 294, sign: 'Capricorn', sign_degrees: 24, house: 2 },
    },
    houses: { cusps: [250, 280, 310, 340, 10, 40, 70, 100, 130, 160, 190, 220], ascendant: 250, mc: 160, system: 'P' },
    aspects: [
      { planet1: 'Sun', planet2: 'Mars', aspect: 'sextile', orb: 2, color: '#87a8e8' },
      { planet1: 'Moon', planet2: 'Jupiter', aspect: 'square', orb: 0, color: '#e18a9a' },
      { planet1: 'Venus', planet2: 'Saturn', aspect: 'trine', orb: 1, color: '#a2cbb7' },
      { planet1: 'Sun', planet2: 'Neptune', aspect: 'trine', orb: 2, color: '#a2cbb7' },
    ],
  },
};

export const comparisonSampleChart: SavedChart = {
  event_id: -2,
  label: 'Second sample chart',
  event_data: {
    positions: {
      Sun: { longitude: 34, sign: 'Taurus', sign_degrees: 4 },
      Moon: { longitude: 293, sign: 'Capricorn', sign_degrees: 23 },
      Mercury: { longitude: 59, sign: 'Taurus', sign_degrees: 29 },
      Venus: { longitude: 280, sign: 'Capricorn', sign_degrees: 10 },
      Mars: { longitude: 102, sign: 'Cancer', sign_degrees: 12 },
    },
  },
};

export const sampleComparison: Comparison = {
  id: -1,
  labelA: sample.label,
  labelB: comparisonSampleChart.label,
  subjectA: 'event:-1',
  subjectB: 'event:-2',
  relationship: 'general',
  pros: ['It can feel natural to offer each other emotional support. [[aspect:1]]'],
  cons: ['You may show affection in different ways. [[aspect:2]]'],
  summary: '## How these charts connect\nThe **Sun and Moon** point to an easy rapport. [[aspect:1]]\nThe **Moon and Venus** suggest that you may need to talk about what makes each of you feel cared for. [[aspect:2]]',
  aspects: [
    { a: 'Sun', b: 'Moon', aspect: 'trine', orb: 1 },
    { a: 'Moon', b: 'Venus', aspect: 'square', orb: 1 },
  ],
  createdAt: '2026-01-01',
};
