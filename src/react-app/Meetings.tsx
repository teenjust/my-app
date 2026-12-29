import { useState } from "react";
import type { Meeting } from "./api";
import MeetingDetail from "./MeetingDetail";
import MeetingForm from "./MeetingForm";
import { totalOf, useMeetings, won } from "./meetingUtils";

export type MeetingView = { name: "list" } | { name: "new" } | { name: "detail" | "edit"; id: number };

type Props = { view: MeetingView; onView: (view: MeetingView) => void };

export default function Meetings({ view, onView }: Props) {
  const { meetings, loading, error, run } = useMeetings();
  const [keyword, setKeyword] = useState("");

  if (loading) return <p className="empty">불러오는 중…</p>;
  const errorText = error && <p className="error" role="alert">{error}</p>;
  const meeting: Meeting | undefined = "id" in view ? meetings.find((m) => m.id === view.id) : undefined;

  if (view.name === "new" || (view.name === "edit" && meeting)) {
    return (
      <>
        {errorText}
        <MeetingForm
          key={meeting?.id ?? "new"}
          meeting={meeting}
          run={run}
          onSaved={(id) => onView({ name: "detail", id })}
          onCancel={() => onView(meeting ? { name: "detail", id: meeting.id } : { name: "list" })}
        />
      </>
    );
  }

  if (view.name === "detail" && meeting) {
    return (
      <>
        {errorText}
        <MeetingDetail
          meeting={meeting}
          run={run}
          onBack={() => onView({ name: "list" })}
          onEdit={() => onView({ name: "edit", id: meeting.id })}
        />
      </>
    );
  }

  const shown = meetings.filter((m) => m.title.includes(keyword.trim()));
  return (
    <>
      <p className="hint">모임을 등록하고, 모임을 눌러 내용과 지출을 관리합니다.</p>
      <div className="search">
        <input type="search" aria-label="모임 찾기" placeholder="모임제목으로 찾기" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
        <button className="primary" onClick={() => onView({ name: "new" })}>+ 모임 등록</button>
      </div>
      {errorText}
      {shown.length === 0 ? (
        <p className="empty">{keyword ? "찾는 모임이 없습니다." : "등록된 모임이 없습니다."}</p>
      ) : (
        <ul className="meeting-list">
          {shown.map((m) => (
            <li key={m.id}>
              <button onClick={() => onView({ name: "detail", id: m.id })}>
                <span>
                  <strong>{m.title}</strong>
                  <small>{m.date} · 참석 {m.attendees.length}명</small>
                </span>
                <span className="money">{won(totalOf([m]))} ›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
