import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publicKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');
export const auth = supabaseUrl && publicKey && apiUrl ? createClient(supabaseUrl, publicKey, {
  auth: {
    storage: {
      getItem: SecureStore.getItemAsync,
      setItem: SecureStore.setItemAsync,
      removeItem: SecureStore.deleteItemAsync,
    },
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
}).auth : null;

export const callbackUrl = 'pythia://auth/callback';
export const siteUrl = 'https://pythia-astrology.com';
export const webRecoveryUrl = siteUrl + '/reset-password';
export const privacyUrl = siteUrl + '/privacy';

export async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const session = (await auth?.getSession())?.data.session;
  if (!session) throw new Error('Sign in to continue.');
  const result = await fetch(apiUrl + path, {
    method,
    headers: { Authorization: session.access_token, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout?.(120_000),
  });
  const data = await result.json().catch(() => null);
  if (!result.ok || data === null) {
    throw new Error(data?.error || data?.message || data?.response || ('Pythia returned HTTP ' + result.status + '. Try again.'));
  }
  return data;
}

export type ChartInput = {
  year: number; month: number; day: number; time: string; location: string; houseSystem?: string;
};
export type Position = { longitude: number; sign: string; sign_degrees: string | number; house?: number; speed?: number };
export type Chart = {
  meta?: { location?: string; date?: string; inputs?: ChartInput };
  positions?: Record<string, Position>;
  houses?: { cusps: number[]; ascendant: number; mc: number; system: string } | null;
  aspects?: { planet1: string; planet2: string; aspect: string; color?: string; orb?: number }[];
};
export type SavedChart = { event_id: number; label: string; event_data: Chart };
export type Conversation = { conversationId: number; title: string; messageCount: number };
export type Message = {
  messageId: number;
  userMessage: string; assistantResponse: string;
  isEncrypted?: boolean; userMessageEncrypted?: string; assistantResponseEncrypted?: string;
  encryptionIVUser?: string; encryptionIVAssistant?: string;
};
export type KeyMaterial = { exists: false } | {
  exists: true; encryptedMasterKey: string; masterKeyIV: string; keyDerivationSalt: string;
  encryptedMasterKeyRecovery?: string; recoveryKeyIV?: string;
};

export function describe(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

export function asChart(row: Omit<SavedChart, 'event_data'> & {event_data: Chart | string}): SavedChart {
  try {
    return { ...row, event_id: Number(row.event_id),
      event_data: typeof row.event_data === 'string' ? JSON.parse(row.event_data) || {} : row.event_data || {} };
  } catch {
    return { ...row, event_data: {} };
  }
}
