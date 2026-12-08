import type { SavedChart } from './api';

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
