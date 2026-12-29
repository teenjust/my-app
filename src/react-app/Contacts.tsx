import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { createContact, deleteContact, searchContacts, type Contact } from "./api";
import { formatPhone } from "./phone";

const emptyForm = { name: "", phone: "", address: "" };

export default function Contacts() {
  const [keyword, setKeyword] = useState("");
  const [query, setQuery] = useState(""); // 마지막으로 조회한 검색어
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = useRef(0); // 늦게 도착한 이전 응답은 무시

  const load = useCallback(async (q: string) => {
    const seq = ++latest.current;
    setLoading(true);
    setError("");
    try {
      const rows = await searchContacts(q);
      if (seq !== latest.current) return;
      setContacts(rows);
      setQuery(q);
    } catch (e) {
      if (seq !== latest.current) return;
      setContacts([]);
      setError((e as Error).message);
    } finally {
      if (seq === latest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load("");
  }, [load]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    load(keyword.trim());
  }

  function openForm() {
    setForm(emptyForm);
    setFormError("");
    dialog.current?.showModal();
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      await createContact(form);
      dialog.current?.close();
      setKeyword("");
      await load("");
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function onDelete(c: Contact) {
    if (!window.confirm(`${c.name} (${c.phone}) 항목을 삭제할까요?`)) return;
    try {
      await deleteContact(c.id);
      await load(query);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function onDownload() {
    try {
      const { downloadExcel } = await import("./excel");
      await downloadExcel(contacts);
    } catch {
      setError("엑셀 파일을 만들지 못했습니다.");
    }
  }

  // '-'를 자동으로 넣고, 중간을 고쳐도 커서 위치를 유지
  function onPhoneChange(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const digitsBefore = input.value.slice(0, input.selectionStart ?? 0).replace(/\D/g, "").length;
    const phone = formatPhone(input.value);
    flushSync(() => setForm((f) => ({ ...f, phone })));
    let pos = 0;
    for (let n = 0; pos < phone.length && n < digitsBefore; pos++) {
      if (/\d/.test(phone[pos])) n++;
    }
    input.setSelectionRange(pos, pos);
  }

  const field = (key: keyof typeof emptyForm) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) =>
      setForm((f) => ({ ...f, [key]: e.target.value })),
  });

  return (
    <>
      <form className="search" role="search" onSubmit={onSearch}>
        <input
          type="search"
          aria-label="검색어"
          placeholder="이름, 전화번호, 주소"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <button className="primary">조회</button>
      </form>

      <div className="toolbar">
        <span>{loading ? "조회 중…" : `총 ${contacts.length}건`}</span>
        <div className="group">
          <button className="primary" onClick={openForm}>+ 등록</button>
          <button onClick={onDownload} disabled={loading || contacts.length === 0}>
            엑셀 내려받기
          </button>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      {contacts.length > 0 ? (
        <table>
          <thead>
            <tr>
              <th>이름</th>
              <th>전화번호</th>
              <th>주소</th>
              <th aria-label="삭제" />
            </tr>
          </thead>
          <tbody>
            {contacts.map((c) => (
              <tr key={c.id}>
                <td className="name">{c.name}</td>
                <td className="phone"><a href={`tel:${c.phone}`}>{formatPhone(c.phone)}</a></td>
                <td className="address">{c.address}</td>
                <td className="actions">
                  <button className="danger" onClick={() => onDelete(c)}>삭제</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        !loading && !error && (
          <p className="empty">{query ? "조회 결과가 없습니다." : "등록된 주소록이 없습니다."}</p>
        )
      )}

      <dialog ref={dialog}>
        <form onSubmit={onSave}>
          <h2>주소록 등록</h2>
          <label>
            이름
            <input required maxLength={50} autoComplete="off" {...field("name")} />
          </label>
          <label>
            전화번호
            <input
              required
              type="tel"
              inputMode="numeric"
              maxLength={20}
              placeholder="010-1234-5678"
              autoComplete="off"
              value={form.phone}
              onChange={onPhoneChange}
            />
          </label>
          <label>
            주소
            <input maxLength={200} autoComplete="off" {...field("address")} />
          </label>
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
