import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { chromium } from "playwright";

const widgetDir = resolve(import.meta.dir, "../packages/ui/dist/widget");
const staticImport = /(?:^|[;\n}])\s*(?:import|export)\s*(?:[^'"()]*?\bfrom\s*)?["']\.\/([^"']+\.js)["']/g;

function findChunkCycles() {
  const files = readdirSync(widgetDir).filter((file) => file.endsWith(".js"));
  const graph = new Map(
    files.map((file) => [
      file,
      [...readFileSync(join(widgetDir, file), "utf8").matchAll(staticImport)].map((match) => match[1] as string),
    ]),
  );

  const cycles = new Set<string>();
  const done = new Set<string>();

  function visit(file: string, path: string[]) {
    const index = path.indexOf(file);
    if (index !== -1) {
      cycles.add([...path.slice(index), file].join(" -> "));
      return;
    }
    if (done.has(file)) return;
    for (const dep of graph.get(file) ?? []) visit(dep, [...path, file]);
    done.add(file);
  }

  for (const file of files) visit(file, []);
  return [...cycles];
}

async function loadWidget() {
  const server = Bun.serve({
    fetch(req) {
      const { pathname } = new URL(req.url);
      if (pathname === "/") {
        const html = `<!doctype html><body><swapkit-widget></swapkit-widget><script type="module" src="/swapkit-widget.js"></script></body>`;
        return new Response(html, { headers: { "Content-Type": "text/html" } });
      }
      return new Response(Bun.file(join(widgetDir, pathname)));
    },
    port: 0,
  });

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.goto(server.url.href);
    const registered = await page
      .waitForFunction(() => !!customElements.get("swapkit-widget"), null, { timeout: 30_000 })
      .then(() => true)
      .catch(() => false);

    return { errors, registered };
  } finally {
    await browser.close();
    server.stop(true);
  }
}

const cycles = findChunkCycles();
if (cycles.length) {
  console.error("Widget chunks import each other, which can crash the widget on load:");
  for (const cycle of cycles) console.error(`  ${cycle}`);
  process.exit(1);
}
console.log("No import cycles between widget chunks");

const { errors, registered } = await loadWidget();
if (!registered) {
  console.error("The widget did not register <swapkit-widget> in the browser");
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}
console.log("Widget loads in Chromium");
