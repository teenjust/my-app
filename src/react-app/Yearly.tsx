import { useState, type FormEvent } from "react";
import AttendeeCount from "./AttendeeCount";
import { countOf, groupBy, totalOf, useMeetings, won } from "./meetingUtils";

export default function Yearly() {
  const { meetings, loading, error } = useMeetings();
  const [input, setInput] = useState(String(new Date().getFullYear()));
  const [year, setYear] = useState(input);

  const inYear = meetings.filter((m) => m.date.startsWith(`${year}-`));
  const groups = groupBy(inYear, (m) => m.title).sort(([a], [b]) => a.localeCompare(b));

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setYear(input);
  }

  return (
    <>
      <form className="search" onSubmit={onSubmit}>
        <input type="number" required min={2000} max={2100} aria-label="조회 년도" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="primary">조회</button>
      </form>
      <p>{year}년 모임제목별 합계</p>
      {error && <p className="error" role="alert">{error}</p>}
      {loading ? (
        <p className="empty">조회 중…</p>
      ) : groups.length === 0 ? (
        <p className="empty">{year}년 내역이 없습니다.</p>
      ) : (
        <table className="data">
          <thead>
            <tr><th>모임제목</th><th>모임 수</th><th>출석 인원</th><th className="num">금액</th></tr>
          </thead>
          <tbody>
            {groups.map(([title, list]) => (
              <tr key={title}>
                <td data-label="모임제목">{title}</td>
                <td data-label="모임 수">{list.length}회</td>
                <td data-label="출석 인원"><AttendeeCount meetings={list} title={title} /></td>
                <td data-label="금액" className="num">{won(totalOf(list))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>합계</td><td>{inYear.length}회</td><td>{countOf(inYear)}명</td>
              <td className="num">{won(totalOf(inYear))}</td>
            </tr>
          </tfoot>
        </table>
      )}
    </>
  );
}
