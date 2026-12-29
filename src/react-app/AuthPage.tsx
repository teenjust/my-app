import { useState, type FormEvent } from "react";
import { login, signup } from "./api";

export default function AuthPage({ onLogin }: { onLogin: () => Promise<void> }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const isSignup = mode === "signup";

  function switchMode() {
    setMode(isSignup ? "login" : "signup");
    setPassword("");
    setConfirm("");
    setError("");
    setNotice("");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (isSignup && password !== confirm) return setError("비밀번호가 서로 다릅니다.");
    setBusy(true);
    try {
      if (isSignup) {
        await signup(name, loginId, password);
        switchMode();
        setNotice("가입 신청이 접수되었습니다. 관리자 승인 후 로그인하세요.");
      } else {
        await login(loginId, password);
        await onLogin();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <form onSubmit={onSubmit}>
        <h1>{isSignup ? "회원가입" : "주소록 로그인"}</h1>
        {isSignup && (
          <label>
            이름
            <input required maxLength={50} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label>
          아이디
          <input required maxLength={20} autoCapitalize="none" autoComplete="username"
            placeholder={isSignup ? "영문, 숫자 4~20자" : ""}
            value={loginId} onChange={(e) => setLoginId(e.target.value)} />
        </label>
        <label>
          비밀번호
          <input required type="password" minLength={isSignup ? 8 : undefined} maxLength={64}
            autoComplete={isSignup ? "new-password" : "current-password"}
            placeholder={isSignup ? "8자 이상" : ""}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {isSignup && (
          <label>
            비밀번호 확인
            <input required type="password" maxLength={64} autoComplete="new-password"
              value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p className="notice" role="status">{notice}</p>}
        <button className="primary" disabled={busy}>
          {busy ? "처리 중…" : isSignup ? "가입 신청" : "로그인"}
        </button>
        <button type="button" onClick={switchMode}>
          {isSignup ? "로그인으로 돌아가기" : "회원가입"}
        </button>
      </form>
    </main>
  );
}
