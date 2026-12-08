import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { supabase } from "./supabaseClient";
import { apiFetch, type Profile } from "./api";

// ---- Which saved chart is "me" (shared across the page) ----

let meChartId: number | null = null;
let meLoaded = false;
let meLoading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function loadMe() {
  if (meLoaded || meLoading) return;
  meLoading = apiFetch<Profile>("/profile")
    .then((p) => { meChartId = p.chartEventId ?? null; meLoaded = true; emit(); })
    .catch(() => {})
    .finally(() => { meLoading = null; });
}

export function useMeChart() {
  const id = useSyncExternalStore(
    (l) => { listeners.add(l); loadMe(); return () => listeners.delete(l); },
    () => meChartId,
    () => null,
  );
  const setMe = async (eventId: number | null) => {
    const previous = meChartId;
    meChartId = eventId; emit();
    try {
      await apiFetch("/profile/me", { method: "PUT", body: { chartEventId: eventId } });
    } catch (e) {
      meChartId = previous; emit();
      throw e;
    }
  };
  return [id, setMe] as const;
}

// Forget the cached "me" when the signed-in user changes.
supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_IN" || event === "SIGNED_OUT") { meLoaded = false; meChartId = null; emit(); }
});

// ---- Photos ----

// Shrinks an image to at most 1024px on its longest side and re-encodes it as JPEG.
async function prepareImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that image."))), "image/jpeg", 0.85),
  );
}

export async function uploadChartPhoto(eventId: number, file: File): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in again.");
  const body = await prepareImage(file);
  const res = await fetch(`${import.meta.env.VITE_API_URI}/astro-event/${eventId}/photo`, {
    method: "PUT",
    headers: { Authorization: token, "Content-Type": "image/jpeg" },
    body,
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error || "Upload failed.");
  return json.photoUrl as string;
}

export function Avatar({ url, label, size = 40 }: { url?: string | null; label: string; size?: number }) {
  const initial = (label || "?").trim().charAt(0).toUpperCase();
  return url ? (
    <img src={url} alt={label} width={size} height={size}
      className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-indigo-800 font-semibold text-indigo-100"
      style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {initial}
    </span>
  );
}

// Photo (click to add/change/remove) plus a "This is me" toggle, for one saved chart.
export function ChartPhotoAndMe({ eventId, label, photoUrl }: { eventId: number; label: string; photoUrl?: string | null }) {
  const [photo, setPhoto] = useState<string | null>(photoUrl || null);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [meId, setMe] = useMeChart();
  const isMe = meId === eventId;

  useEffect(() => { setPhoto(photoUrl || null); }, [photoUrl]);

  async function onFile(file?: File) {
    if (!file) return;
    setBusy(true); setMenuOpen(false);
    try { setPhoto(await uploadChartPhoto(eventId, file)); }
    catch (e) { window.alert(e instanceof Error ? e.message : "Upload failed."); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  async function removePhoto() {
    setMenuOpen(false);
    if (!window.confirm(`Remove the photo for ${label}?`)) return;
    setBusy(true);
    try { await apiFetch(`/astro-event/${eventId}/photo`, { method: "DELETE" }); setPhoto(null); }
    catch (e) { window.alert(e instanceof Error ? e.message : "Couldn't remove it."); }
    finally { setBusy(false); }
  }

  async function toggleMe() {
    try { await setMe(isMe ? null : eventId); }
    catch (e) { window.alert(e instanceof Error ? e.message : "Couldn't save that."); }
  }

  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <button type="button" disabled={busy} onClick={() => (photo ? setMenuOpen((o) => !o) : input.current?.click())}
          title={photo ? `Change photo for ${label}` : `Add a photo for ${label}`}
          aria-label={photo ? `Change photo for ${label}` : `Add a photo for ${label}`}
          className={`rounded-full ring-2 ring-transparent hover:ring-indigo-400 ${busy ? "opacity-50" : ""}`}>
          <Avatar url={photo} label={label} size={36} />
        </button>
        {menuOpen && (
          <div className="absolute left-0 z-20 mt-1 w-36 rounded-lg border border-gray-600 bg-gray-800 text-sm shadow-xl">
            <button type="button" className="block w-full px-3 py-2 text-left hover:bg-gray-700" onClick={() => input.current?.click()}>Change photo</button>
            <button type="button" className="block w-full px-3 py-2 text-left text-red-300 hover:bg-gray-700" onClick={() => void removePhoto()}>Remove photo</button>
          </div>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])} />
      </div>
      <button type="button" onClick={() => void toggleMe()}
        title={isMe ? "This chart is you. Click to unset." : "Mark this chart as you"}
        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${isMe ? "bg-indigo-500 text-white" : "border border-gray-500 text-gray-300 hover:border-indigo-400 hover:text-white"}`}>
        {isMe ? "★ Me" : "This is me"}
      </button>
      <a href={`/compare?event=${eventId}`} title={`Compare ${label} with someone`}
        className="rounded-full border border-indigo-400 px-2 py-0.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-600 hover:text-white">
        ✦ Compare
      </a>
    </div>
  );
}
