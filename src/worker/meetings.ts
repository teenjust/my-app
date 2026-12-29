import { Hono, type Context } from "hono";
import type { AppEnv } from "./auth";

const isDate = (v: string) => {
  const t = Date.parse(`${v}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(t) && new Date(t).toISOString().startsWith(v);
};

async function readBody(c: Context<AppEnv>) {
  const body = (await c.req.json<Record<string, unknown>>().catch(() => null)) ?? {};
  const text = (key: string) => {
    const v = body[key];
    return typeof v === "string" ? v.trim() : "";
  };
  return { body, text };
}

function meetingError(title: string, date: string) {
  if (!title || title.length > 100) return "모임제목을 1~100자로 입력하세요.";
  if (!isDate(date)) return "모임일자를 확인하세요.";
  return "";
}

export const meetings = new Hono<AppEnv>();

// 모임 목록 (출석자와 지출 포함)
meetings.get("/", async (c) => {
  const db = c.env.DB;
  const [m, a, e] = await db.batch<Record<string, unknown>>([
    db.prepare(
      "SELECT id, title, meeting_date AS date, content FROM meetings ORDER BY meeting_date DESC, title",
    ),
    db.prepare("SELECT meeting_id AS meetingId, contact_id AS contactId, name, phone FROM attendees ORDER BY name"),
    db.prepare(
      `SELECT id, meeting_id AS meetingId, used_date AS usedDate, place, amount, note
         FROM expenses ORDER BY used_date DESC, id DESC`,
    ),
  ]);

  return c.json(
    m.results.map((meeting) => ({
      ...meeting,
      attendees: a.results.filter((x) => x.meetingId === meeting.id),
      expenses: e.results.filter((x) => x.meetingId === meeting.id),
    })),
  );
});

// 모임 등록(POST), 수정(PUT /:id)
async function saveMeeting(c: Context<AppEnv>, meetingId?: number) {
  const { body, text } = await readBody(c);
  const title = text("title");
  const date = text("date");
  const content = text("content");
  const ids = body.contactIds;

  const error = meetingError(title, date);
  if (error) return c.json({ error }, 400);
  if (content.length > 1000) return c.json({ error: "내용은 1000자 이내로 입력하세요." }, 400);
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) {
    return c.json({ error: "참석자를 확인하세요." }, 400);
  }

  const db = c.env.DB;
  const same = await db
    .prepare("SELECT id FROM meetings WHERE title = ?1 AND meeting_date = ?2")
    .bind(title, date)
    .first<{ id: number }>();
  if (same && same.id !== meetingId) {
    return c.json({ error: "같은 제목과 일자의 모임이 이미 있습니다." }, 409);
  }

  let id = meetingId;
  if (id === undefined) {
    const row = await db
      .prepare("INSERT INTO meetings (title, meeting_date, content) VALUES (?1, ?2, ?3) RETURNING id")
      .bind(title, date, content)
      .first<{ id: number }>();
    id = row!.id;
  } else {
    const { meta } = await db
      .prepare("UPDATE meetings SET title = ?1, meeting_date = ?2, content = ?3 WHERE id = ?4")
      .bind(title, date, content, id)
      .run();
    if (meta.changes === 0) return c.json({ error: "삭제된 모임입니다." }, 404);
  }

  const json = JSON.stringify(ids);
  await db.batch([
    db
      .prepare("DELETE FROM attendees WHERE meeting_id = ?1 AND contact_id NOT IN (SELECT value FROM json_each(?2))")
      .bind(id, json),
    db
      .prepare(
        `INSERT OR IGNORE INTO attendees (meeting_id, contact_id, name, phone)
         SELECT ?1, id, name, phone FROM address_book WHERE id IN (SELECT value FROM json_each(?2))`,
      )
      .bind(id, json),
  ]);
  return c.json({ id });
}

meetings.post("/", (c) => saveMeeting(c));
meetings.put("/:id", (c) => saveMeeting(c, Number(c.req.param("id"))));

// 모임 삭제 (출석, 지출도 함께 삭제)
meetings.delete("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const db = c.env.DB;
  await db.batch([
    db.prepare("DELETE FROM attendees WHERE meeting_id = ?1").bind(id),
    db.prepare("DELETE FROM expenses WHERE meeting_id = ?1").bind(id),
    db.prepare("DELETE FROM meetings WHERE id = ?1").bind(id),
  ]);
  return c.body(null, 204);
});

// 지출 등록: 모임 번호(키)로 연결
async function readExpense(c: Context<AppEnv>) {
  const { body, text } = await readBody(c);
  const usedDate = text("usedDate");
  const place = text("place");
  const note = text("note");
  const amount = body.amount;

  if (!isDate(usedDate)) return { error: "사용일자를 확인하세요." };
  if (!place || place.length > 100) return { error: "사용처를 1~100자로 입력하세요." };
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0 || amount > 1_000_000_000) {
    return { error: "비용은 0 ~ 10억 사이의 숫자로 입력하세요." };
  }
  if (note.length > 200) return { error: "비고는 200자 이내로 입력하세요." };
  return { values: [usedDate, place, amount, note] as const };
}

meetings.post("/:id/expenses", async (c) => {
  const { values, error } = await readExpense(c);
  if (!values) return c.json({ error }, 400);
  // 모임이 있을 때만 저장
  const { meta } = await c.env.DB.prepare(
    `INSERT INTO expenses (meeting_id, used_date, place, amount, note)
     SELECT id, ?2, ?3, ?4, ?5 FROM meetings WHERE id = ?1`,
  )
    .bind(Number(c.req.param("id")), ...values)
    .run();
  if (meta.changes === 0) return c.json({ error: "삭제된 모임입니다." }, 404);
  return c.body(null, 201);
});

export const expenses = new Hono<AppEnv>();

expenses.put("/:id", async (c) => {
  const { values, error } = await readExpense(c);
  if (!values) return c.json({ error }, 400);
  const { meta } = await c.env.DB.prepare(
    "UPDATE expenses SET used_date = ?2, place = ?3, amount = ?4, note = ?5 WHERE id = ?1",
  )
    .bind(Number(c.req.param("id")), ...values)
    .run();
  if (meta.changes === 0) return c.json({ error: "삭제된 지출입니다." }, 404);
  return c.body(null, 204);
});

expenses.delete("/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM expenses WHERE id = ?1")
    .bind(Number(c.req.param("id")))
    .run();
  return c.body(null, 204);
});
