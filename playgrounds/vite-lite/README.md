# SwapKit Playground - Vite Lite

This playground provides a minimal setup to get SwapKit working in Vite with HMR and some ESLint rules.

## Getting Started

To run the development server:

```bash
# From the monorepo root
bun install
bun build:ci
bun playground:vite-lite dev
```

## Browser smoke test

CI builds the studio image (`Dockerfile`) and loads `/studio/` and
`/widget.html` in headless Chromium. The test fails on an uncaught exception, a
script that doesn't load, or a page that doesn't render. Build checks alone
missed the 0.31.1 chunk cycle, which threw only once a browser ran the code.

```bash
# From the monorepo root (needs docker)
docker build -f playgrounds/vite-lite/Dockerfile -t studio-smoke .
playgrounds/vite-lite/smoke/smoke.sh studio-smoke
```

On failure, `smoke-out/` holds a screenshot and the console log for each failed
page. The Playwright version is the `playwright-core` devDependency in
`package.json`; the test uses the browser image of that same version.

## PR previews

`preview-build.yaml` is the Cloud Build config for per-PR previews of the
studio: it builds the image, runs the smoke test above, and pushes the image,
and a deploy step then serves it behind IAP and links it on the PR. The
infrastructure lives in swapkit/devops `infrastructure/widget/previews`. The
deploy refuses a build whose image name, timeout or machine type differs from
what that infrastructure expects, so change both together.

<!-- preview cleanup test 1 -->
<!-- preview cleanup test 2 -->
