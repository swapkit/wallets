// Browser smoke test for the studio image: loads the React studio and the
// web-component demo in headless Chromium and fails if either page throws,
// fails to load a script, or doesn't render.
//
// Usage: node smoke.mjs <base-url> [out-dir]
//   base-url  where the studio image is served, e.g. http://studio:8080
//   out-dir   where screenshots and console logs go on failure (default ./smoke-out)
//
// Why it exists: 0.31.1 shipped a web-component build whose chunks imported
// each other in a cycle ("Cannot access 'HashMD' before initialization").
// Every build step passed and nothing failed until a browser ran the code.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const READY_TIMEOUT_MS = 60_000;
const PAGE_TIMEOUT_MS = 30_000;
// Errors from lazily loaded chunks surface shortly after first render.
const SETTLE_MS = 3_000;
const ERROR_BOUNDARY_TEXT = "Something went wrong";

const [base, outDir = "smoke-out"] = process.argv.slice(2);
if (!base) {
  console.error("usage: node smoke.mjs <base-url> [out-dir]");
  process.exit(2);
}

// `.swapkit-widget-target` is the root of the loaded widget, not its Suspense
// skeleton, so seeing it means the lazy widget chunk loaded and rendered.
const pages = [
  { name: "studio", path: "/studio/", ready: ".studio-layout__widget .swapkit-widget-target" },
  { name: "widget", path: "/widget.html", ready: "swapkit-widget #swapkit-widget-root .swapkit-widget-target" },
];
const origin = new URL(base).origin;

async function waitForReady() {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  let last = "no response";
  while (Date.now() < deadline) {
    try {
      const res = await fetch(new URL("/health", base), { signal: AbortSignal.timeout(5_000) });
      if (res.ok) return;
      last = `HTTP ${res.status}`;
    } catch (error) {
      last = error.cause?.code ?? error.message;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${base}/health not ready after ${READY_TIMEOUT_MS / 1000}s (${last})`);
}

async function check(browser, { name, path, ready }) {
  const problems = [];
  const consoleLog = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(PAGE_TIMEOUT_MS);
  // Only the image under test is real. Everything else (SwapKit API, Sentry,
  // token logos) gets a 401, so the result doesn't depend on outside services
  // and PR builds send no telemetry. The widget has to cope with a rejected
  // API anyway: it ships with no key on the demo page.
  await context.route(
    (url) => url.origin !== origin,
    (route) =>
      route.fulfill({ body: '{"error":"blocked by smoke test"}', contentType: "application/json", status: 401 }),
  );

  page.on("pageerror", (error) => problems.push(`uncaught: ${error.message}`));
  page.on("console", (msg) => consoleLog.push(`[${msg.type()}] ${msg.text()}`));
  page.on("requestfailed", (req) => {
    if (req.resourceType() === "script") problems.push(`script failed: ${req.url()} (${req.failure()?.errorText})`);
  });
  page.on("request", (req) => {
    if (req.url().includes("/vendor-polkadot-")) problems.push(`Polkadot loaded before it is needed: ${req.url()}`);
  });
  page.on("response", (res) => {
    if (res.request().resourceType() === "script" && res.status() >= 400)
      problems.push(`script HTTP ${res.status()}: ${res.url()}`);
  });

  try {
    const res = await page.goto(new URL(path, base).href, { waitUntil: "load" });
    if (!res?.ok()) problems.push(`page HTTP ${res?.status()}`);
    await page.locator(ready).waitFor({ state: "visible" });
    await page.waitForTimeout(SETTLE_MS);
    if (!(await page.locator(ready).isVisible())) problems.push(`${ready} disappeared after rendering`);
    if (await page.getByText(ERROR_BOUNDARY_TEXT).count())
      problems.push(`error boundary shown: "${ERROR_BOUNDARY_TEXT}"`);
  } catch (error) {
    problems.push(`not rendered: ${error.message.split("\n")[0]}`);
  }

  if (problems.length) {
    mkdirSync(outDir, { recursive: true });
    await page.screenshot({ fullPage: true, path: join(outDir, `${name}.png`) }).catch(() => {});
    writeFileSync(join(outDir, `${name}.console.log`), `${consoleLog.join("\n")}\n`);
  }
  await context.close();
  return problems;
}

await waitForReady();
const browser = await chromium.launch();
let failed = false;
for (const target of pages) {
  const problems = await check(browser, target);
  if (problems.length) {
    failed = true;
    console.log(`FAIL ${target.name} ${target.path}`);
    for (const problem of problems) console.log(`  ${problem}`);
  } else {
    console.log(`ok   ${target.name} ${target.path}`);
  }
}
await browser.close();
if (failed) {
  console.log(`screenshots and console logs: ${outDir}`);
  process.exit(1);
}
