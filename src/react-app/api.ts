export type Contact = {
  id: number;
  name: string;
  phone: string;
  address: string;
  created_at: string;
};

export type NewContact = Pick<Contact, "name" | "phone" | "address">;

export type User = { id: number; loginId: string; name: string; role: "user" | "admin" };
export type Member = User & { status: "pending" | "approved"; createdAt: string };

async function request(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  if (!res.ok) {
    // 로그인이 만료되면 로그인 화면으로 돌아감
    if (res.status === 401 && !url.startsWith("/api/auth/")) window.location.reload();
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `요청에 실패했습니다. (${res.status})`);
  }
  return res;
}

export async function searchContacts(q: string): Promise<Contact[]> {
  const res = await request(`/api/contacts?q=${encodeURIComponent(q)}`);
  return res.json();
}

export async function createContact(contact: NewContact): Promise<void> {
  await request("/api/contacts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contact),
  });
}

export async function deleteContact(id: number): Promise<void> {
  await request(`/api/contacts/${id}`, { method: "DELETE" });
}

const post = (url: string, body: object = {}) =>
  request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export async function getMe(): Promise<User | null> {
  const res = await fetch("/api/auth/me");
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`서버 오류가 발생했습니다. (${res.status})`);
  return res.json();
}

export const login = (loginId: string, password: string) =>
  post("/api/auth/login", { loginId, password });
export const signup = (name: string, loginId: string, password: string) =>
  post("/api/auth/signup", { name, loginId, password });
export const logout = () => post("/api/auth/logout");

export async function listMembers(): Promise<Member[]> {
  return (await request("/api/admin/users")).json();
}
export const approveMember = (id: number) => post(`/api/admin/users/${id}/approve`);
export async function removeMember(id: number): Promise<void> {
  await request(`/api/admin/users/${id}`, { method: "DELETE" });
}
