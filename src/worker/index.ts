import { Hono } from "hono";
import { admin, auth, requireLogin, type AppEnv } from "./auth";
import { expenses, meetings } from "./meetings";

// "DB"는 wrangler 설정의 d1_databases.binding 이름과 같아야 합니다.
const app = new Hono<AppEnv>();

// POST 요청은 JSON만 허용 (다른 사이트의 폼 전송 차단)
app.use("/api/*", async (c, next) => {
  if (c.req.method === "POST" && !c.req.header("content-type")?.includes("application/json")) {
    return c.json({ error: "JSON 형식으로 보내주세요." }, 415);
  }
  await next();
});

app.route("/api/auth", auth);
app.route("/api/admin", admin);

// 주소록 API는 로그인한 사용자만
app.use("/api/contacts", requireLogin);
app.use("/api/contacts/*", requireLogin);

// 모임, 지출 API도 로그인 필요
app.use("/api/meetings", requireLogin);
app.use("/api/meetings/*", requireLogin);
app.use("/api/expenses", requireLogin);
app.use("/api/expenses/*", requireLogin);
app.route("/api/meetings", meetings);
app.route("/api/expenses", expenses);

// 조회: /api/contacts?q=검색어 (이름, 전화번호, 주소)
app.get("/api/contacts", async (c) => {
  const q = (c.req.query("q") ?? "").trim();
  // 전화번호는 하이픈 없이 입력해도 찾을 수 있게 숫자만 비교
  const digits = /^[\d\s-]+$/.test(q) ? q.replace(/\D/g, "") : "";

  // D1의 LIKE는 패턴 길이 제한(50바이트)이 있어 instr()을 사용
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, phone, address, created_at
       FROM address_book
      WHERE ?1 = ''
         OR instr(lower(name), lower(?1)) > 0
         OR instr(phone, ?1) > 0
         OR instr(lower(address), lower(?1)) > 0
         OR (?2 <> '' AND instr(replace(replace(phone, '-', ''), ' ', ''), ?2) > 0)
      ORDER BY name, id`,
  )
    .bind(q, digits)
    .all();

  return c.json(results);
});

// 등록
app.post("/api/contacts", async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const name = text(body?.name);
  const phone = text(body?.phone);
  const address = text(body?.address);

  if (!name || name.length > 50) {
    return c.json({ error: "이름을 1~50자로 입력하세요." }, 400);
  }
  if (!/^[\d+\-\s()]{3,20}$/.test(phone)) {
    return c.json({ error: "전화번호는 숫자와 - 로 3~20자 입력하세요." }, 400);
  }
  if (address.length > 200) {
    return c.json({ error: "주소는 200자 이내로 입력하세요." }, 400);
  }

  const row = await c.env.DB.prepare(
    "INSERT INTO address_book (name, phone, address) VALUES (?1, ?2, ?3) RETURNING *",
  )
    .bind(name, phone, address)
    .first();

  return c.json(row, 201);
});

// 삭제
app.delete("/api/contacts/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "잘못된 번호입니다." }, 400);

  const { meta } = await c.env.DB.prepare("DELETE FROM address_book WHERE id = ?1")
    .bind(id)
    .run();

  if (meta.changes === 0) return c.json({ error: "이미 삭제된 항목입니다." }, 404);
  return c.body(null, 204);
});

export default app;
