// Charset param checks for media types (typescript, single file, no dependencies)
import { readFileSync } from "node:fs";

interface Finding {
  type: number;
  line: number;
  value: string;
  ok: boolean;
  message: string;
}

const KNOWN_CHARSETS = new Set([
  "utf-8", "us-ascii", "utf-16", "utf-16le", "utf-16be", "iso-8859-1", "iso-8859-2",
  "iso-8859-15", "windows-1250", "windows-1251", "windows-1252", "shift_jis", "euc-jp",
  "euc-kr", "gb2312", "gbk", "gb18030", "big5",
]);

function checkCharset(value: string): { ok: boolean; message: string } {
  const parts = value.split(";").map((p) => p.trim());
  const essence = (parts[0] ?? "").toLowerCase();
  const slash = essence.indexOf("/");
  if (slash < 1 || slash === essence.length - 1) {
    return { ok: false, message: "not of the form type/subtype" };
  }
  const top = essence.slice(0, slash);
  const structured = essence.endsWith("+json") || essence === "application/json";
  let charset: string | undefined;
  for (const p of parts.slice(1)) {
    const m = /^charset\s*=\s*"?([^"]*)"?$/i.exec(p);
    if (m !== null) charset = (m[1] ?? "").trim().toLowerCase();
  }
  if (charset === undefined) {
    return top === "text"
      ? { ok: false, message: "text type without a charset parameter" }
      : { ok: true, message: "no charset parameter needed" };
  }
  if (structured || ["image", "audio", "video", "font"].includes(top)) {
    return { ok: false, message: `${essence} does not define a charset parameter` };
  }
  if (!KNOWN_CHARSETS.has(charset)) {
    return { ok: false, message: `unknown charset "${charset}"` };
  }
  return { ok: true, message: `charset ${charset}` };
}

function show(f: Finding): string {
  return `[${f.ok ? "OK" : "FAIL"}] gexam type=${f.type} line=${f.line} ${f.value}: ${f.message}`;
}

function typesIn(text: string): { line: number; value: string }[] {
  const out: { line: number; value: string }[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const value = raw.trim();
    if (value !== "" && !value.startsWith("#")) out.push({ line: i + 1, value });
  });
  return out;
}

export function run(args: string[]): number {
  const path = args[0];
  if (path === undefined) {
    console.error("gexam: no input file given");
    return 2;
  }
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    console.error(`gexam: cannot read ${path}`);
    return 2;
  }
  let failed = false;
  typesIn(text).forEach((t, i) => {
    const v = checkCharset(t.value);
    console.log(show({ type: i + 1, line: t.line, value: t.value, ...v }));
    if (!v.ok) failed = true;
  });
  return failed ? 1 : 0;
}

if (/(^|[\\/])index\.(ts|js|mjs|cjs)$/.test(process.argv[1] ?? "")) {
  process.exitCode = run(process.argv.slice(2));
}
