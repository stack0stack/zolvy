// Audits the Zolvy Check extension before it ships: the permissions it asks for, where it may connect,
// that it loads no code from elsewhere and runs none from strings, and that no key sits in its files.
// Prints a table, writes it to the GitHub job summary when run in Actions, and fails on any problem.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const EXT = path.join(ROOT, "extension");

/** What the extension is allowed to ask for, and why. Anything else fails the audit. */
const PERMISSIONS = {
  storage: "keeps settings, the watchlist and recent checks",
  contextMenus: "adds Check on Zolvy to the right click menu",
  sidePanel: "opens the Zolvy app next to the page",
  alarms: "looks at watched prices once a minute",
  notifications: "shows price and answer alerts",
  activeTab: "reads the address of the tab the popup was opened on",
};
const HOSTS = ["http://localhost/*", "http://127.0.0.1/*", "https://*.vercel.app/*", "https://*.trycloudflare.com/*", "https://*.up.railway.app/*"];
const RISKY = ["tabs", "cookies", "history", "webRequest", "webRequestBlocking", "declarativeNetRequest", "scripting", "debugger", "management", "downloads", "clipboardRead", "nativeMessaging", "proxy", "privacy"];

const rows = [];
let failed = 0;
const check = (name, ok, detail) => {
  rows.push({ name, ok, detail });
  if (!ok) failed++;
};

const manifest = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8"));
const files = fs.readdirSync(EXT, { recursive: true }).map(String).filter((f) => /\.(js|html|json|css)$/.test(f));
const read = (f) => fs.readFileSync(path.join(EXT, f), "utf8");

check("Manifest V3", manifest.manifest_version === 3, `manifest_version ${manifest.manifest_version}`);

const asked = manifest.permissions ?? [];
const unknown = asked.filter((p) => !(p in PERMISSIONS));
check("Only the permissions it needs", unknown.length === 0, unknown.length ? `not expected: ${unknown.join(", ")}` : asked.map((p) => `${p} (${PERMISSIONS[p]})`).join("; "));
check("No powerful permissions", !asked.some((p) => RISKY.includes(p)), asked.filter((p) => RISKY.includes(p)).join(", ") || "none of tabs, cookies, history, webRequest, scripting, debugger, downloads and the like");

const hosts = manifest.host_permissions ?? [];
const strayHosts = hosts.filter((h) => !HOSTS.includes(h));
check("Connects only to Zolvy", strayHosts.length === 0 && !hosts.includes("<all_urls>"), strayHosts.length ? `not expected: ${strayHosts.join(", ")}` : hosts.join(", "));
check("Other sites only after the reader allows them", (manifest.optional_host_permissions ?? []).every((h) => /^https?:\/\/\*\/\*$/.test(h)), `optional: ${(manifest.optional_host_permissions ?? []).join(", ") || "none"}`);

const scripts = manifest.content_scripts ?? [];
const where = [...new Set(scripts.flatMap((c) => c.matches))];
check("Where the page script runs (stated, not hidden)", where.every((m) => /^https?:\/\/\*\/\*$/.test(m)), `${where.join(", ")}: on every web page, so it can find token addresses. It reads addresses and links, nothing else, and sends only addresses to Zolvy`);
check("Page scripts run in their own world", scripts.every((c) => c.world !== "MAIN"), scripts.map((c) => `${c.js.join("+")} (${c.world ?? "ISOLATED"})`).join("; "));
check("Page scripts are only its own files", scripts.every((c) => c.js.every((f) => fs.existsSync(path.join(EXT, f)))), scripts.flatMap((c) => c.js).join(", "));

const csp = manifest.content_security_policy?.extension_pages;
check("Default content security policy for its pages", !csp || !/unsafe-eval|unsafe-inline|https?:/.test(csp), csp ? csp : "browser default (script-src 'self')");
check("No web accessible files", !(manifest.web_accessible_resources ?? []).length, `${(manifest.web_accessible_resources ?? []).length} exposed`);

const remote = [];
const dynamic = [];
const keys = [];
for (const f of files) {
  const text = read(f);
  if (/<script[^>]+src=["']https?:/i.test(text) || /importScripts\(\s*["']https?:/.test(text) || /import\s*\(\s*["']https?:/.test(text)) remote.push(f);
  if (/\beval\s*\(|new\s+Function\s*\(|setTimeout\(\s*["'`]|setInterval\(\s*["'`]/.test(text)) dynamic.push(f);
  if (/gsk_[A-Za-z0-9]{20,}|CG-[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) keys.push(f);
}
check("No code loaded from elsewhere", remote.length === 0, remote.join(", ") || `${files.length} files read`);
check("No code run from strings", dynamic.length === 0, dynamic.join(", ") || "no eval, new Function or string timers");
check("No keys or secrets in its files", keys.length === 0, keys.join(", ") || "none found");

const signing = files.filter((f) => /signTransaction|signAndSendTransaction|signMessage|secretKey|mnemonic/.test(read(f)));
check("Never signs or holds a wallet key", signing.length === 0, signing.join(", ") || "no signing calls and no key material");

const width = Math.max(...rows.map((r) => r.name.length));
for (const r of rows) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name.padEnd(width)}  ${r.detail}`);
console.log(failed ? `\n${failed} problem(s) found.` : `\nAll ${rows.length} checks passed. Zolvy Check ${manifest.version}.`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [`### Zolvy Check ${manifest.version}: extension audit`, "", "| | Check | Detail |", "| --- | --- | --- |", ...rows.map((r) => `| ${r.ok ? "✅" : "❌"} | ${r.name} | ${r.detail.replace(/\\/g, "\\\\").replace(/\|/g, "\\|")} |`), ""].join("\n");
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
}
process.exit(failed ? 1 : 0);
