import type { AspectReference } from "./synastryAspects";
import { supabase } from "./supabaseClient";

// Calls the Pythia API with the signed-in user's token. Throws with the server's message on failure.
export async function apiFetch<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  const res = await fetch(`${import.meta.env.VITE_API_URI}${path}`, {
    method: options.method || "GET",
    headers: { Authorization: token, ...(options.body ? { "Content-Type": "application/json" } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error || json?.message || json?.response || `Request failed (${res.status}).`);
  return json as T;
}

export type Signs = { sun: string | null; moon: string | null; rising: string | null };
export type Profile = {
  userId: string;
  displayName: string;
  bio: string | null;
  lookingFor: string | null;
  photoUrl: string | null;
  isPublic: boolean;
  signs: Signs;
  chartEventId?: number | null;
};
export type SavedEvent = { event_id: number; label: string; photo_url?: string | null; event_data?: any };
export type Comparison = {
  id: number;
  labelA: string;
  labelB: string;
  relationship: string;
  summary: string;
  createdAt: string;
  pros?: string[];
  cons?: string[];
  aspects?: AspectReference[];
  readingSource?: "library" | "ai";
  photoA?: string | null;
  photoB?: string | null;
  subjectA?: string;
  subjectB?: string;
  shareToken?: string | null;
};

export const LOOKING_FOR: Record<string, string> = {
  friends: "Friends",
  dating: "Dating",
  networking: "Networking",
  anything: "Open to anything",
};

export function signsLine(signs?: Signs | null) {
  if (!signs) return "";
  return [
    signs.sun && `☉ ${signs.sun}`,
    signs.moon && `☽ ${signs.moon}`,
    signs.rising && `↑ ${signs.rising}`,
  ].filter(Boolean).join("  ·  ");
}

export type MeetPerson = {
  userId: string;
  displayName: string;
  bio?: string | null;
  lookingFor?: string | null;
  photoUrl?: string | null;
  signs: Signs;
};
export type MeetConversation = {
  person: MeetPerson;
  lastMessage: { id: number; body: string; fromMe: boolean; createdAt: string };
  unread: number;
};
export type MeetMessage = { id: number; fromMe: boolean; body: string; createdAt: string };
