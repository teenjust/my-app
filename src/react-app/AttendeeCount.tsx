import { useState } from "react";
import type { Meeting } from "./api";

// 인원수 버튼: 누르면 모임별 참석자 명단을 보여줌
export default function AttendeeCount({ meetings, title }: { meetings: Meeting[]; title: string }) {
  const [open, setOpen] = useState(false);
  const count = meetings.reduce((sum, m) => sum + m.attendees.length, 0);
  if (count === 0) return <span className="muted">0명</span>;

  return (
    <>
      <button className="link" onClick={() => setOpen(true)}>{count}명</button>
      {open && (
        <dialog ref={(el) => { if (el && !el.open) el.showModal(); }} onClose={() => setOpen(false)}>
          <h2>{title} 참석자</h2>
          {meetings.filter((m) => m.attendees.length > 0).map((m) => (
            <section key={m.id}>
              <h3>{m.date} {m.title} ({m.attendees.length}명)</h3>
              <p>{m.attendees.map((a) => a.name).join(", ")}</p>
            </section>
          ))}
          <div className="buttons">
            <button onClick={(e) => e.currentTarget.closest("dialog")?.close()}>닫기</button>
          </div>
        </dialog>
      )}
    </>
  );
}
