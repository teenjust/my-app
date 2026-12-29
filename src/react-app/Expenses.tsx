import { useState, type FormEvent } from "react";
import { createExpense, deleteExpense, type Meeting } from "./api";
import AttendeeCount from "./AttendeeCount";
import { groupBy, today, totalOf, useMeetings, won } from "./meetingUtils";

const views = {
  list: "전체 내역",
  month: "월별",
  title: "모임제목별",
  date: "모임일자별",
} as const;

const emptyForm = () => ({ title: "", date: today(), usedDate: today(), place: "", amount: "", note: "" });

export default function Expenses() {
  const { meetings, loading, error, run } = useMeetings();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState<keyof typeof views>("list");
  const [filter, setFilter] = useState({ month: "", title: "", date: "" });

  const titles = [...new Set(meetings.map((m) => m.title))].sort();
  const shown = meetings.filter(
    (m) =>
      (!filter.month || m.date.startsWith(filter.month)) &&
      (!filter.title || m.title === filter.title) &&
      (!filter.date || m.date === filter.date),
  );
  const rows = shown.flatMap((m) => m.expenses.map((e) => ({ ...e, meeting: m })));
  const groupKey = (m: Meeting) =>
    view === "month" ? m.date.slice(0, 7) : view === "title" ? m.title : m.date;
  const groups = groupBy(shown, groupKey);
  if (view === "title") groups.sort(([a], [b]) => a.localeCompare(b));

  const field = (key: keyof ReturnType<typeof emptyForm>) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const ok = await run(() =>
      createExpense({ ...form, amount: Number(form.amount.replace(/,/g, "")) }),
    );
    // 같은 모임의 지출을 이어서 입력할 수 있게 제목, 일자는 유지
    if (ok) setForm((f) => ({ ...f, place: "", amount: "", note: "" }));
    setSaving(false);
  }

  return (
    <>
      <form className="card" onSubmit={onSubmit}>
        <label>모임제목<input required maxLength={100} list="meeting-titles" {...field("title")} /></label>
        <label>모임일자<input required type="date" {...field("date")} /></label>
        <label>사용일자<input required type="date" {...field("usedDate")} /></label>
        <label>사용처<input required maxLength={100} {...field("place")} /></label>
        <label>
          비용(원)
          <input
            required
            inputMode="numeric"
            value={form.amount}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
              setForm((f) => ({ ...f, amount: digits && Number(digits).toLocaleString("ko-KR") }));
            }}
          />
        </label>
        <label>비고<input maxLength={200} {...field("note")} /></label>
        <button className="primary" disabled={saving}>{saving ? "저장 중…" : "지출 저장"}</button>
        <datalist id="meeting-titles">
          {titles.map((t) => <option key={t} value={t} />)}
        </datalist>
      </form>

      <div className="tabs">
        {(Object.keys(views) as (keyof typeof views)[]).map((key) => (
          <button key={key} className={view === key ? "primary" : ""} aria-pressed={view === key} onClick={() => setView(key)}>
            {views[key]}
          </button>
        ))}
      </div>

      <div className="filters">
        <label>월<input type="month" value={filter.month} onChange={(e) => setFilter({ ...filter, month: e.target.value })} /></label>
        <label>
          모임제목
          <select value={filter.title} onChange={(e) => setFilter({ ...filter, title: e.target.value })}>
            <option value="">전체</option>
            {titles.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>모임일자<input type="date" value={filter.date} onChange={(e) => setFilter({ ...filter, date: e.target.value })} /></label>
        <button onClick={() => setFilter({ month: "", title: "", date: "" })}>초기화</button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {loading ? (
        <p className="empty">조회 중…</p>
      ) : (view === "list" ? rows.length : groups.length) === 0 ? (
        <p className="empty">조회된 내역이 없습니다.</p>
      ) : view === "list" ? (
        <table className="data">
          <thead>
            <tr>
              <th>모임제목</th><th>모임일자</th><th>사용일자</th><th>사용처</th>
              <th className="num">비용</th><th>비고</th><th>인원</th><th aria-label="삭제" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td data-label="모임제목">{r.meeting.title}</td>
                <td data-label="모임일자">{r.meeting.date}</td>
                <td data-label="사용일자">{r.usedDate}</td>
                <td data-label="사용처">{r.place}</td>
                <td data-label="비용" className="num">{won(r.amount)}</td>
                <td data-label="비고">{r.note}</td>
                <td data-label="인원"><AttendeeCount meetings={[r.meeting]} title={r.meeting.title} /></td>
                <td className="actions">
                  <button className="danger" onClick={() => {
                    if (window.confirm(`${r.place} ${won(r.amount)} 지출을 삭제할까요?`)) run(() => deleteExpense(r.id));
                  }}>삭제</button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={4}>합계 ({rows.length}건)</td><td className="num">{won(totalOf(shown))}</td><td colSpan={3} /></tr>
          </tfoot>
        </table>
      ) : (
        <table className="data">
          <thead>
            <tr><th>{views[view].replace("별", "")}</th><th>모임 수</th><th>출석 인원</th><th className="num">금액</th></tr>
          </thead>
          <tbody>
            {groups.map(([key, list]) => (
              <tr key={key}>
                <td data-label={views[view].replace("별", "")}>{key}</td>
                <td data-label="모임 수">{list.length}회</td>
                <td data-label="출석 인원"><AttendeeCount meetings={list} title={key} /></td>
                <td data-label="금액" className="num">{won(totalOf(list))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3}>합계</td><td className="num">{won(totalOf(shown))}</td></tr>
          </tfoot>
        </table>
      )}
    </>
  );
}
