// 숫자만 남기고 한국 전화번호 형식으로 '-'를 넣음
export function formatPhone(value: string) {
  if (value.trim().startsWith("+")) return value; // 국제번호는 그대로
  const d = value.replace(/\D/g, "");
  const join = (...parts: string[]) => parts.filter(Boolean).join("-");

  // 02 (서울)
  if (d.startsWith("02")) {
    const n = d.slice(0, 10);
    const mid = n.length > 9 ? 6 : 5;
    return join(n.slice(0, 2), n.slice(2, mid), n.slice(mid));
  }
  // 1588, 1644 등 대표번호
  if (/^1[5-9]/.test(d)) return join(d.slice(0, 4), d.slice(4, 8));
  // 010, 031, 070 등
  const n = d.slice(0, 11);
  const mid = n.startsWith("010") || n.length > 10 ? 7 : 6;
  return join(n.slice(0, 3), n.slice(3, mid), n.slice(mid));
}
