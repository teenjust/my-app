import { Fragment, useState } from "react";
import type { Meeting } from "./api";
import AttendeeCount from "./AttendeeCount";
import { countOf, groupBy, totalOf, useMeetings, won } from "./meetingUtils";

const views = {
  month: { label: "월별", key: (m: Meeting) => m.date.slice(0, 7) },
  title: { label: "모임제목별", key: (m: Meeting) => m.title },
  date: { label: "모임일자별", key: (m: Meeting) => m.date },
};

export default function Report({ onOpen }: { onOpen: (id: number) => void }) {
  const { meetings, loading, error } = useMeetings();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [view, setView] = useState<keyof typeof views>("month");
  const [opened, setOpened] = useState("");

  const inYear = meetings.filter((m) => m.date.startsWith(`${year}-`));
  const groups = groupBy(inYear, views[view].key);
  if (view === "title") groups.sort(([a], [b]) => a.localeCompare(b));

  return (
    <>
      <p className="hint">항목을 누르면 해당 모임이 펼쳐집니다.</p>
      <label className="year">
        조회 년도
        <input type="number" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} />
      </label>
      <div className="tabs">
        {(Object.keys(views) as (keyof typeof views)[]).map((key) => (
          <button key={key} aria-pressed={view === key} onClick={() => { setView(key); setOpened(""); }}>
            {views[key].label}
          </button>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {loading ? (
        <p className="empty">불러오는 중…</p>
      ) : groups.length === 0 ? (
        <p className="empty">{year}년 모임이 없습니다.</p>
      ) : (
        <table className="report">
          <thead>
            <tr><th>구분</th><th>참석</th><th className="num">지출</th></tr>
          </thead>
          <tbody>
            {groups.map(([key, list]) => (
              <Fragment key={key}>
                <tr>
                  <td>
                    <button className="link" aria-expanded={opened === key} onClick={() => setOpened(opened === key ? "" : key)}>
                      {opened === key ? "▾" : "▸"} {key}
                    </button>
                    <small>모임 {list.length}회</small>
                  </td>
                  <td><AttendeeCount meetings={list} title={key} /></td>
                  <td className="num">{won(totalOf(list))}</td>
                </tr>
                {opened === key && list.map((m) => (
                  <tr key={m.id} className="sub">
                    <td colSpan={2}>
                      <button className="link" onClick={() => onOpen(m.id)}>{m.date} {m.title} ›</button>
                    </td>
                    <td className="num">{won(totalOf([m]))}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
          <tfoot>
            <tr><td>합계</td><td>{countOf(inYear)}명</td><td className="num">{won(totalOf(inYear))}</td></tr>
          </tfoot>
        </table>
      )}
    </>
  );
}
