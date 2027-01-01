import { Link } from "react-router-dom";

export type ChatStatus = { isPlus: boolean; limit: number; used: number; left: number; resetsOn: string };

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });

/** How many chats are left this month, and what to do when there are none. */
export function ChatsLeft({ chats }: { chats: ChatStatus | null }) {
  if (!chats) return null;
  const { isPlus, limit, left, resetsOn } = chats;
  if (left > 0) {
    return (
      <p className="text-sm text-gray-400">
        {left} of {limit} {isPlus ? "" : "free "}chats left this month.
        {!isPlus && <>{" "}<Link to="/plus" className="text-indigo-300 underline">Get 200 a month with Pythia Plus</Link></>}
      </p>
    );
  }
  return (
    <div role="status" className="rounded-lg border border-indigo-700 bg-indigo-950 p-4 text-indigo-100">
      <p className="font-semibold">You’ve used {isPlus ? `all ${limit} of your` : `your ${limit} free`} chats this month.</p>
      <p className="mt-1 text-sm">You can ask again from {day(resetsOn)}.{!isPlus && " With Pythia Plus you get 200 chats a month, your Yearly Horoscope and zodiacal releasing reports."}</p>
      {!isPlus && <Link to="/plus" className="mt-3 inline-block rounded-lg bg-indigo-600 px-5 py-2 font-bold hover:bg-indigo-700">See Pythia Plus</Link>}
    </div>
  );
}
