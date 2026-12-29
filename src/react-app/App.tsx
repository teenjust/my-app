import { useEffect, useState } from "react";
import { getMe, logout, type User } from "./api";
import AuthPage from "./AuthPage";
import Contacts from "./Contacts";
import Members from "./Members";

export default function App() {
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState("");
  const [page, setPage] = useState<"contacts" | "members">("contacts");

  async function refresh() {
    try {
      setUser(await getMe());
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  if (error) return <main><p className="error" role="alert">{error}</p></main>;
  if (user === undefined) return <main><p className="empty">불러오는 중…</p></main>;
  if (user === null) return <AuthPage onLogin={refresh} />;

  async function onLogout() {
    try {
      await logout();
      setPage("contacts");
      setUser(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <main>
      <header>
        <h1>{page === "members" ? "회원 관리" : "주소록"}</h1>
        <div className="group">
          <span className="who">{user.name}</span>
          {user.role === "admin" && (
            <button onClick={() => setPage(page === "members" ? "contacts" : "members")}>
              {page === "members" ? "주소록" : "회원 관리"}
            </button>
          )}
          <button onClick={onLogout}>로그아웃</button>
        </div>
      </header>
      {page === "members" && user.role === "admin" ? <Members /> : <Contacts />}
    </main>
  );
}
