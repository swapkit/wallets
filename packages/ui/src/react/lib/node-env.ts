/**
 * True when the consuming bundler's NODE_ENV is anything but "production".
 *
 * `process.env.NODE_ENV` is statically replaced at build time: the package
 * build (tools/builder) and the CDN widget build both inline "production",
 * so dist/CDN consumers never see dev-only affordances. The vite-lite
 * playground aliases @swapkit/ui to src, so its own mode applies there
 * ("development" under `vite dev`, "production" in deployed builds). The
 * try/catch covers consumers where neither a define nor a process global
 * exists — hidden is the safe default.
 */
export function isNonProductionNodeEnv(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}

// The deployed dev/stage studios are production Vite builds, so the NODE_ENV
// check alone hides the request-params tooling exactly where the team tests
// it. These SwapKit-owned hosts opt in explicitly; the prod studio and
// customer embeds are never in this list.
const DEV_TOOLING_HOSTS = ["widget-dev.swapkit.dev", "widget-stage.swapkit.dev"];

// Per-PR studio previews on Cloud Run, named in swapkit/devops infrastructure/widget/previews.
const STUDIO_PREVIEW_HOST = /^pr-\d+---widget-studio-preview-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/;

export function isStudioPreviewHost(hostname: string): boolean {
  return STUDIO_PREVIEW_HOST.test(hostname);
}

function currentHostname() {
  return typeof window !== "undefined" ? (window.location?.hostname ?? "") : "";
}

/**
 * Gate for developer request tooling (extra quote/swap params): the host app's
 * explicit `devTooling` choice, otherwise any non-production build, plus the
 * deployed dev/stage studio hosts and PR previews.
 */
export function isDevToolingEnabled(override?: boolean): boolean {
  if (override !== undefined) return override;
  if (isNonProductionNodeEnv()) return true;
  const hostname = currentHostname();
  return DEV_TOOLING_HOSTS.includes(hostname) || isStudioPreviewHost(hostname);
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]"]);

export function isLocalHost(): boolean {
  if (typeof window === "undefined" || !window.location) return false;
  const { hostname } = window.location;
  return LOCAL_HOSTNAMES.has(hostname) || hostname.endsWith(".localhost") || hostname.endsWith(".local");
}

const DEV_HOSTS = ["widget-dev.swapkit.dev", "swap-dev.swapkit.dev"];

export function isDevHost(): boolean {
  const hostname = currentHostname();
  return DEV_HOSTS.includes(hostname) || isStudioPreviewHost(hostname);
}

// Local or non-production builds never report to Sentry.
export function isTelemetryEnvironment(): boolean {
  return !isNonProductionNodeEnv() && !isLocalHost();
}
