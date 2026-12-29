import { useEffect, useState, type FormEvent } from "react";
import { deleteMeeting, saveAttendance, searchContacts, type Contact, type Meeting } from "./api";
import AttendeeCount from "./AttendeeCount";
import { today, useMeetings } from "./meetingUtils";
import { formatPhone } from "./phone";

export default function Attendance() {
  const { meetings, loading, error, run } = useMeetings();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactError, setContactError] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today);
  const [content, setContent] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [keyword, setKeyword] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    searchContacts("").then(setContacts, (e: Error) => setContactError(e.message));
  }, []);

  // 이미 저장된 모임(제목+일자)을 입력하면 기존 출석을 불러옴
  const existing = meetings.find((m) => m.title === title.trim() && m.date === date);
  useEffect(() => {
    if (!existing) return;
    setContent(existing.content);
    setSelected(existing.attendees.map((a) => a.contactId));
  }, [existing?.id]);

  // 주소록에서 삭제된 기존 출석자도 목록에 남김
  const people = [
    ...contacts.map((c) => ({ id: c.id, name: c.name, phone: c.phone })),
    ...(existing?.attendees ?? [])
      .filter((a) => !contacts.some((c) => c.id === a.contactId))
      .map((a) => ({ id: a.contactId, name: a.name, phone: a.phone })),
  ];
  const visible = people.filter((p) => p.name.includes(keyword.trim()));

  function reset() {
    setTitle("");
    setDate(today());
    setContent("");
    setSelected([]);
    setKeyword("");
  }

  function edit(m: Meeting) {
    setNotice("");
    setTitle(m.title);
    setDate(m.date);
    setContent(m.content);
    setSelected(m.attendees.map((a) => a.contactId));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice("");
    if (await run(() => saveAttendance({ title, date, content, contactIds: selected }))) {
      reset();
      setNotice("저장했습니다.");
    }
    setSaving(false);
  }

  return (
    <>
      <form className="card" onSubmit={onSubmit}>
        <label>
          모임제목
          <input required maxLength={100} list="attendance-titles" value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>모임일자<input required type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="wide">내용<textarea rows={3} maxLength={1000} value={content} onChange={(e) => setContent(e.target.value)} /></label>
        <datalist id="attendance-titles">
          {[...new Set(meetings.map((m) => m.title))].map((t) => <option key={t} value={t} />)}
        </datalist>

        <fieldset className="wide">
          <legend>출석자 (선택 {selected.length}명)</legend>
          <input type="search" aria-label="이름 찾기" placeholder="이름 찾기" value={keyword} onChange={(e) => setKeyword(e.target.value)} />
          <div className="people">
            {visible.map((p) => (
              <label key={p.id} className="person">
                <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} />
                <span>{p.name}<small>{formatPhone(p.phone)}</small></span>
              </label>
            ))}
            {visible.length === 0 && <p className="muted">주소록에 해당하는 사람이 없습니다.</p>}
          </div>
        </fieldset>

        {existing && <p className="notice wide">이미 저장된 모임입니다. 저장하면 내용이 수정됩니다.</p>}
        <div className="buttons wide">
          <button type="button" onClick={() => { reset(); setNotice(""); }}>새로 입력</button>
          <button className="primary" disabled={saving}>{saving ? "저장 중…" : "출석 저장"}</button>
        </div>
      </form>

      {notice && <p className="notice" role="status">{notice}</p>}
      {(error || contactError) && <p className="error" role="alert">{error || contactError}</p>}
      {loading ? (
        <p className="empty">조회 중…</p>
      ) : meetings.length === 0 ? (
        <p className="empty">저장된 모임이 없습니다.</p>
      ) : (
        <table className="data">
          <thead>
            <tr><th>모임일자</th><th>모임제목</th><th>내용</th><th>인원</th><th aria-label="처리" /></tr>
          </thead>
          <tbody>
            {meetings.map((m) => (
              <tr key={m.id}>
                <td data-label="모임일자">{m.date}</td>
                <td data-label="모임제목">{m.title}</td>
                <td data-label="내용" className="clip" title={m.content}>{m.content}</td>
                <td data-label="인원"><AttendeeCount meetings={[m]} title={m.title} /></td>
                <td className="actions">
                  <div className="group">
                    <button onClick={() => edit(m)}>수정</button>
                    <button className="danger" onClick={() => {
                      if (window.confirm(`${m.date} ${m.title} 모임을 삭제할까요?\n출석과 지출 내역도 함께 삭제됩니다.`)) run(() => deleteMeeting(m.id));
                    }}>삭제</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
