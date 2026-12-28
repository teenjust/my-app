export type Contact = {
  id: number;
  name: string;
  phone: string;
  address: string;
  created_at: string;
};

export type NewContact = Pick<Contact, "name" | "phone" | "address">;

async function request(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  if (!res.ok) {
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
