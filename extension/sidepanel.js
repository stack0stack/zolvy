// The side panel: the whole Zolvy app next to the page, so every Zolvy feature is one tap away from
// any site. Buttons in the page panel and the popup send it to the right Zolvy page.
const UI = globalThis.ZolvyUI;
document.head.insertAdjacentHTML("beforeend", `<style>${UI.CSS}</style>`);
const frame = document.getElementById("app");
const off = document.getElementById("off");
let last = "/";

async function go(path) {
  last = path || "/";
  const ping = await UI.api("ping");
  if (!ping.ok) {
    frame.hidden = true;
    off.hidden = false;
    return;
  }
  off.hidden = true;
  frame.hidden = false;
  const url = `${ping.server}${last}`;
  if (frame.src !== url) frame.src = url;
}

chrome.storage.session.get("sidePath").then(({ sidePath }) => go(sidePath && Date.now() - sidePath.at < 20_000 ? sidePath.path : "/"));
chrome.storage.session.onChanged.addListener((changes) => {
  if (changes.sidePath?.newValue) void go(changes.sidePath.newValue.path);
});
document.getElementById("retry").addEventListener("click", () => go(last));
