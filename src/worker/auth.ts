import { Hono, type Context, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

export type User = { id: number; loginId: string; name: string; role: "user" | "admin" };
export type AppEnv = { Bindings: { DB: D1Database }; Variables: { user: User } };

const COOKIE = "session";
const SESSION_SECONDS = 60 * 60 * 24 * 7; // 7일
const MAX_FAILS = 5;
const LOCK_SECONDS = 60 * 10;

const now = () => Math.floor(Date.now() / 1000);
const toHex = (buf: ArrayBuffer | Uint8Array) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const randomHex = (bytes: number) => toHex(crypto.getRandomValues(new Uint8Array(bytes)));
const sha256 = async (text: string) =>
  toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));

// 비밀번호는 원문을 저장하지 않고 PBKDF2 해시로 저장 (Workers 최대 100,000회)
async function hashPassword(password: string, salt: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  return toHex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 100_000 },
      key,
      256,
    ),
  );
}

async function findUser(c: Context<AppEnv>): Promise<User | null> {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  return c.env.DB.prepare(
    `SELECT u.id, u.login_id AS loginId, u.name, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?1 AND s.expires_at > ?2 AND u.status = 'approved'`,
  )
    .bind(await sha256(token), now())
    .first<User>();
}

export const requireLogin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = await findUser(c);
  if (!user) return c.json({ error: "로그인이 필요합니다." }, 401);
  c.set("user", user);
  await next();
};

const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (c.get("user").role !== "admin") return c.json({ error: "관리자만 사용할 수 있습니다." }, 403);
  await next();
};

async function readBody(c: Context<AppEnv>) {
  const body = await c.req.json<Record<string, unknown>>().catch(() => null);
  const text = (key: string) => {
    const v = body?.[key];
    return typeof v === "string" ? v : "";
  };
  return {
    loginId: text("loginId").trim().toLowerCase(),
    name: text("name").trim(),
    password: text("password"),
  };
}

export const auth = new Hono<AppEnv>();

// 회원가입: 승인 대기 상태로 저장
auth.post("/signup", async (c) => {
  const { loginId, name, password } = await readBody(c);
  if (!name || name.length > 50) return c.json({ error: "이름을 1~50자로 입력하세요." }, 400);
  if (!/^[a-z0-9_]{4,20}$/.test(loginId)) {
    return c.json({ error: "ID는 영문, 숫자, _ 로 4~20자 입력하세요." }, 400);
  }
  if (password.length < 8 || password.length > 64) {
    return c.json({ error: "비밀번호는 8~64자로 입력하세요." }, 400);
  }

  const salt = randomHex(16);
  const { meta } = await c.env.DB.prepare(
    "INSERT OR IGNORE INTO users (login_id, name, password_hash, salt) VALUES (?1, ?2, ?3, ?4)",
  )
    .bind(loginId, name, await hashPassword(password, salt), salt)
    .run();

  if (meta.changes === 0) return c.json({ error: "이미 사용 중인 ID입니다." }, 409);
  return c.body(null, 201);
});

auth.post("/login", async (c) => {
  const { loginId, password } = await readBody(c);
  const wrong = { error: "ID 또는 비밀번호가 올바르지 않습니다." };

  const row = await c.env.DB.prepare("SELECT * FROM users WHERE login_id = ?1")
    .bind(loginId)
    .first<{
      id: number; password_hash: string; salt: string; status: string;
      failed_count: number; locked_until: number;
    }>();
  if (!row || password.length > 64) return c.json(wrong, 401);

  if (row.locked_until > now()) {
    return c.json({ error: "로그인 실패가 많아 잠겼습니다. 10분 뒤 다시 시도하세요." }, 429);
  }

  if ((await hashPassword(password, row.salt)) !== row.password_hash) {
    const fails = row.failed_count + 1;
    await c.env.DB.prepare("UPDATE users SET failed_count = ?1, locked_until = ?2 WHERE id = ?3")
      .bind(fails >= MAX_FAILS ? 0 : fails, fails >= MAX_FAILS ? now() + LOCK_SECONDS : 0, row.id)
      .run();
    return c.json(wrong, 401);
  }

  if (row.status !== "approved") {
    return c.json({ error: "관리자 승인 대기 중인 계정입니다." }, 403);
  }

  const token = randomHex(32);
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET failed_count = 0, locked_until = 0 WHERE id = ?1").bind(row.id),
    c.env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?1").bind(now()),
    c.env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, ?2, ?3)")
      .bind(await sha256(token), row.id, now() + SESSION_SECONDS),
  ]);

  setCookie(c, COOKIE, token, {
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
    secure: new URL(c.req.url).protocol === "https:",
    maxAge: SESSION_SECONDS,
  });
  return c.body(null, 204);
});

auth.post("/logout", async (c) => {
  const token = getCookie(c, COOKIE);
  if (token) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?1")
      .bind(await sha256(token))
      .run();
  }
  deleteCookie(c, COOKIE, { path: "/" });
  return c.body(null, 204);
});

auth.get("/me", requireLogin, (c) => c.json(c.get("user")));

export const admin = new Hono<AppEnv>();
admin.use("*", requireLogin, requireAdmin);

admin.get("/users", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT id, login_id AS loginId, name, role, status, created_at AS createdAt
       FROM users ORDER BY status = 'approved', id`,
  ).all();
  return c.json(results);
});

admin.post("/users/:id/approve", async (c) => {
  await c.env.DB.prepare("UPDATE users SET status = 'approved' WHERE id = ?1")
    .bind(Number(c.req.param("id")))
    .run();
  return c.body(null, 204);
});

// 가입 거절 또는 계정 삭제 (관리자 계정은 제외)
admin.delete("/users/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const { meta } = await c.env.DB.prepare("DELETE FROM users WHERE id = ?1 AND role <> 'admin'")
    .bind(id)
    .run();
  if (meta.changes === 0) return c.json({ error: "삭제할 수 없는 계정입니다." }, 400);
  await c.env.DB.prepare("DELETE FROM sessions WHERE user_id = ?1").bind(id).run();
  return c.body(null, 204);
});
