import { useEffect, useState } from "react";
import { listMeetings, type Meeting } from "./api";

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
export const today = () => new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD
export const totalOf = (meetings: Meeting[]) =>
  meetings.reduce((sum, m) => sum + m.expenses.reduce((s, e) => s + e.amount, 0), 0);
export const countOf = (meetings: Meeting[]) =>
  meetings.reduce((sum, m) => sum + m.attendees.length, 0);

export function groupBy(meetings: Meeting[], key: (m: Meeting) => string) {
  const map = new Map<string, Meeting[]>();
  for (const m of meetings) map.set(key(m), [...(map.get(key(m)) ?? []), m]);
  return [...map];
}

// 모임 목록을 불러오고, 저장/삭제 후 다시 불러옴
export function useMeetings() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function run(action?: () => Promise<unknown>) {
    setError("");
    try {
      await action?.();
      setMeetings(await listMeetings());
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    run();
  }, []);

  return { meetings, loading, error, run };
}
