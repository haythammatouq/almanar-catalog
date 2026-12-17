// Copies the country flags the agent invitation can show (every code in src/lib/visitor-country.ts) from the
// flag-icons package (MIT) into public/media/flags, so the site serves them itself. Run after changing the list.
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "src/lib/visitor-country.ts"), "utf8");
const codes = [...new Set([...src.matchAll(/"([A-Z]{2})"/g)].map((m) => m[1]))];
const from = path.join(root, "node_modules/flag-icons/flags/4x3");
const to = path.join(root, "public/media/flags");
fs.mkdirSync(to, { recursive: true });
for (const c of codes) fs.copyFileSync(path.join(from, `${c.toLowerCase()}.svg`), path.join(to, `${c.toLowerCase()}.svg`));
console.log(`${codes.length} flags → public/media/flags`);
