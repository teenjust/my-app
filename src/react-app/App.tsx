import { useEffect, useState } from "react";
import { getMe, logout, type User } from "./api";
import AuthPage from "./AuthPage";
import Contacts from "./Contacts";
import Meetings, { type MeetingView } from "./Meetings";
import Members from "./Members";
import Report from "./Report";

const pages = {
  contacts: "주소록",
  meetings: "모임등록",
  report: "지출 현황",
  members: "회원 관리",
} as const;

export default function App() {
  const [user, setUser] = useState<User | null>();
  const [error, setError] = useState("");
  const [page, setPage] = useState<keyof typeof pages>("contacts");
  const [meetingView, setMeetingView] = useState<MeetingView>({ name: "list" });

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

  const menu = (Object.keys(pages) as (keyof typeof pages)[]).filter(
    (key) => key !== "members" || user.role === "admin",
  );

  return (
    <main>
      <header>
        <h1>{pages[page]}</h1>
        <div className="group">
          <span className="who">{user.name}</span>
          <button onClick={onLogout}>로그아웃</button>
        </div>
      </header>
      <nav aria-label="메뉴">
        {menu.map((key) => (
          <button key={key} aria-current={page === key ? "page" : undefined} onClick={() => {
              setPage(key);
              setMeetingView({ name: "list" });
            }}
          >
            {pages[key]}
          </button>
        ))}
      </nav>
      {page === "contacts" && <Contacts />}
      {page === "meetings" && <Meetings view={meetingView} onView={setMeetingView} />}
      {page === "report" && (
        <Report
          onOpen={(id) => {
            setMeetingView({ name: "detail", id });
            setPage("meetings");
          }}
        />
      )}
      {page === "members" && user.role === "admin" && <Members />}
    </main>
  );
}
