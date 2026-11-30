// Screenshots of every page, desktop and mobile, signed in as the test admin.
// node tools/offline-preview/shoot.mjs [baseUrl] [outDir] [page,page]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [base = "http://127.0.0.1:8090", dir = "screenshots", only] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const pages = [
  ["club", "/"], ["portfolio", "/portfolio"], ["articles", "/articles"], ["article", "/articles/how-the-desk-is-set"],
  ["session", "/sessions"], ["files", "/downloads"], ["join", "/join"], ["rules", "/rules"], ["desk", "/desk"],
];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--autoplay-policy=no-user-gesture-required"] });
const errors = [];
for (const [label, vp] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: label === "mobile" ? 2 : 1, isMobile: label === "mobile", hasTouch: label === "mobile", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(`${label}: ${m.text()}`); });
  await page.route(/fonts\.(googleapis|gstatic)\.com|open\.spotify\.com/, (r) => r.abort());
  await page.goto(base + "/");
  await page.evaluate(() => { window.__harness.reset(); window.__harness.seed(); window.__harness.signInAdmin(); localStorage.setItem("harness-latency", "0"); });
  for (const [name, path] of pages) {
    if (only && !only.split(",").includes(name)) continue;
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${dir}/${name}-${label}.png`, fullPage: true });
  }
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join("\n") : "no page errors");
