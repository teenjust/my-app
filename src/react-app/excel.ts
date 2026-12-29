import writeXlsxFile from "write-excel-file/browser";
import type { Contact } from "./api";
import { formatPhone } from "./phone";

export async function downloadExcel(contacts: Contact[]) {
  const header = ["이름", "전화번호", "주소", "등록일시"].map((value) => ({
    value,
    fontWeight: "bold" as const,
  }));

  // 모두 문자열로 저장해야 전화번호의 앞자리 0이 유지됩니다.
  const rows = contacts.map((c) =>
    [c.name, formatPhone(c.phone), c.address, c.created_at].map((value) => ({
      value,
      type: String,
    })),
  );

  const today = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD
  await writeXlsxFile([header, ...rows], {
    columns: [{ width: 15 }, { width: 18 }, { width: 50 }, { width: 20 }],
  }).toFile(`주소록_${today}.xlsx`);
}
