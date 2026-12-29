import { useEffect, useState, type FormEvent } from "react";
import { saveMeeting, searchContacts, type Contact, type Meeting } from "./api";
import { today } from "./meetingUtils";
import { formatPhone } from "./phone";

type Props = {
  meeting?: Meeting; // 있으면 수정
  run: (action: () => Promise<unknown>) => Promise<boolean>;
  onSaved: (id: number) => void;
  onCancel: () => void;
};

export default function MeetingForm({ meeting, run, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState(meeting?.title ?? "");
  const [date, setDate] = useState(meeting?.date ?? today);
  const [content, setContent] = useState(meeting?.content ?? "");
  const [selected, setSelected] = useState(() => meeting?.attendees.map((a) => a.contactId) ?? []);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactError, setContactError] = useState("");
  const [keyword, setKeyword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    searchContacts("").then(setContacts, (e: Error) => setContactError(e.message));
  }, []);

  // 주소록에서 삭제된 기존 참석자도 목록에 남김
  const people = [
    ...contacts.map((c) => ({ id: c.id, name: c.name, phone: c.phone })),
    ...(meeting?.attendees ?? [])
      .filter((a) => !contacts.some((c) => c.id === a.contactId))
      .map((a) => ({ id: a.contactId, name: a.name, phone: a.phone })),
  ];
  const visible = people.filter((p) => p.name.includes(keyword.trim()));

  const toggle = (id: number) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    let id = 0;
    const ok = await run(async () => {
      id = await saveMeeting({ title, date, content, contactIds: selected }, meeting?.id);
    });
    setSaving(false);
    if (ok) onSaved(id);
  }

  return (
    <form className="panel form" onSubmit={onSubmit}>
      <h2>{meeting ? "모임 수정" : "모임 등록"}</h2>
      <label>모임제목<input required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label>모임일자<input required type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <label>모임내용<textarea rows={4} maxLength={1000} value={content} onChange={(e) => setContent(e.target.value)} /></label>

      <fieldset>
        <legend>참석자 {selected.length}명 선택</legend>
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
      {contactError && <p className="error" role="alert">{contactError}</p>}

      <div className="buttons">
        <button type="button" onClick={onCancel}>취소</button>
        <button className="primary" disabled={saving}>{saving ? "저장 중…" : "저장"}</button>
      </div>
    </form>
  );
}
