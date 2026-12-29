import { useRef, useState, type FormEvent } from "react";
import { deleteExpense, deleteMeeting, saveExpense, type Expense, type Meeting } from "./api";
import { today, totalOf, won } from "./meetingUtils";

type Props = {
  meeting: Meeting;
  run: (action: () => Promise<unknown>) => Promise<boolean>;
  onBack: () => void;
  onEdit: () => void;
};

export default function MeetingDetail({ meeting, run, onBack, onEdit }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editingId, setEditingId] = useState<number>();
  const [form, setForm] = useState({ usedDate: "", place: "", amount: "", note: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  function openForm(e?: Expense) {
    setEditingId(e?.id);
    setForm(
      e
        ? { usedDate: e.usedDate, place: e.place, amount: e.amount.toLocaleString("ko-KR"), note: e.note }
        : { usedDate: meeting.date || today(), place: "", amount: "", note: "" },
    );
    setFormError("");
    dialog.current?.showModal();
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    let message = "";
    await run(async () => {
      try {
        await saveExpense(meeting.id, { ...form, amount: Number(form.amount.replace(/,/g, "")) }, editingId);
      } catch (e) {
        message = (e as Error).message; // 오류는 입력창 안에 표시
      }
    });
    setSaving(false);
    if (message) setFormError(message);
    else dialog.current?.close();
  }

  async function onDeleteMeeting() {
    if (!window.confirm(`${meeting.title} 모임을 삭제할까요?\n참석자와 지출 내역도 함께 삭제됩니다.`)) return;
    if (await run(() => deleteMeeting(meeting.id))) onBack();
  }

  return (
    <>
      <button className="link" onClick={onBack}>‹ 모임 목록</button>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{meeting.title}</h2>
            <p className="muted">{meeting.date}</p>
          </div>
          <div className="group">
            <button onClick={onEdit}>수정</button>
            <button className="danger" onClick={onDeleteMeeting}>삭제</button>
          </div>
        </div>
        <p className="content">{meeting.content || "모임내용이 없습니다."}</p>
      </section>

      <section className="panel">
        <h3>참석자 {meeting.attendees.length}명</h3>
        <ul className="chips">
          {meeting.attendees.map((a) => <li key={a.contactId}>{a.name}</li>)}
        </ul>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h3>지출 내역 {meeting.expenses.length}건</h3>
          <button className="primary" onClick={() => openForm()}>+ 지출 등록</button>
        </div>
        {meeting.expenses.length === 0 ? (
          <p className="muted">등록된 지출이 없습니다.</p>
        ) : (
          <ul className="expenses">
            {meeting.expenses.map((e) => (
              <li key={e.id}>
                <span>
                  <strong>{e.place}</strong>
                  <small>{e.usedDate}{e.note && ` · ${e.note}`}</small>
                </span>
                <span className="money">{won(e.amount)}</span>
                <span className="group">
                  <button onClick={() => openForm(e)}>수정</button>
                  <button className="danger" onClick={() => {
                    if (window.confirm(`${e.place} ${won(e.amount)} 지출을 삭제할까요?`)) run(() => deleteExpense(e.id));
                  }}>삭제</button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="total"><span>합계</span><span>{won(totalOf([meeting]))}</span></p>
      </section>

      <dialog ref={dialog}>
        <form onSubmit={onSubmit}>
          <h2>{editingId ? "지출 수정" : "지출 등록"}</h2>
          <p className="muted">{meeting.title} ({meeting.date})</p>
          <label>사용일자<input required type="date" value={form.usedDate} onChange={(e) => setForm({ ...form, usedDate: e.target.value })} /></label>
          <label>사용처<input required maxLength={100} value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} /></label>
          <label>
            비용(원)
            <input required inputMode="numeric" value={form.amount} onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
              setForm({ ...form, amount: digits && Number(digits).toLocaleString("ko-KR") });
            }} />
          </label>
          <label>비고<input maxLength={200} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          {formError && <p className="error" role="alert">{formError}</p>}
          <div className="buttons">
            <button type="button" onClick={() => dialog.current?.close()}>취소</button>
            <button className="primary" disabled={saving}>{saving ? "저장 중…" : "저장"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
