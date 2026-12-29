import { useEffect, useState } from "react";
import { approveMember, listMembers, removeMember, type Member } from "./api";

export default function Members() {
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState("");

  async function run(action?: () => Promise<unknown>) {
    setError("");
    try {
      await action?.();
      setMembers(await listMembers());
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    run();
  }, []);

  const pending = members.filter((m) => m.status === "pending").length;

  return (
    <>
      <p>승인 대기 {pending}명 / 전체 {members.length}명</p>
      {error && <p className="error" role="alert">{error}</p>}
      <table>
        <thead>
          <tr><th>이름</th><th>아이디</th><th>상태</th><th aria-label="처리" /></tr>
        </thead>
        <tbody>
          {members.map((m) => (
            <tr key={m.id}>
              <td className="name">{m.name}</td>
              <td>{m.loginId}</td>
              <td>{m.role === "admin" ? "관리자" : m.status === "pending" ? "승인 대기" : "사용 중"}</td>
              <td className="actions">
                {m.role !== "admin" && (
                  <div className="group">
                    {m.status === "pending" && (
                      <button className="primary" onClick={() => run(() => approveMember(m.id))}>승인</button>
                    )}
                    <button className="danger" onClick={() => {
                      if (window.confirm(`${m.name} (${m.loginId}) 계정을 삭제할까요?`)) run(() => removeMember(m.id));
                    }}>
                      {m.status === "pending" ? "거절" : "삭제"}
                    </button>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
