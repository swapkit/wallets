import { addFetchInstrumentationHandler, type HandlerDataFetch } from "@sentry/core";
import {
  BrowserClient,
  breadcrumbsIntegration,
  dedupeIntegration,
  defaultStackParser,
  functionToStringIntegration,
  globalHandlersIntegration,
  linkedErrorsIntegration,
  makeFetchTransport,
  Scope,
} from "@sentry/react";
import { SKConfig } from "@swapkit/helpers";

import { isInvalidApiKey } from "./lib/api-errors";
import { describeError, getErrorCauses } from "./lib/error-causes";
import { isExpectedWalletError } from "./lib/expected-wallet-errors";
import { isDevHost, isTelemetryEnvironment } from "./lib/node-env";
import { sanitizeEvent } from "./sanitize";

export { sanitizeEvent };

/**
 * Default DSN for @swapkit/ui widget telemetry. Errors from inside the widget
 * are reported here regardless of whether the host app has its own Sentry.
 * We use a dedicated BrowserClient bound to a private Scope so we never
 * collide with the host's global Sentry client.
 */
const DEFAULT_WIDGET_DSN =
  "https://ede7a7b9b7dd3de03b64903fc5385421@o4511145607036928.ingest.us.sentry.io/4511150591180800";

declare const __SWAPKIT_VERSION__: string;
declare const __SWAPKIT_IS_DEV__: boolean | undefined;

let widgetScope: Scope | null = null;
let telemetryDisabled = false;

export function disableTelemetry() {
  telemetryDisabled = true;
  widgetScope = null;
}

// Sentry rejects release names that contain a slash, so the package name is not used as is
export function getWidgetRelease() {
  return typeof __SWAPKIT_VERSION__ !== "undefined" ? `swapkit-widget@${__SWAPKIT_VERSION__}` : "swapkit-widget";
}

export function initSentry(options?: { dsn?: string; environment?: string; release?: string; sampleRate?: number }) {
  if (telemetryDisabled || widgetScope) return;
  if (!isTelemetryEnvironment()) return disableTelemetry();

  // Never read import.meta.env here: in the npm package it resolves to the integrator's own variables
  const dsn =
    options?.dsn || (typeof window !== "undefined" && (window as any).__SWAPKIT_SENTRY_DSN__) || DEFAULT_WIDGET_DSN;

  if (!dsn) return;

  const environment =
    options?.environment ||
    (typeof __SWAPKIT_IS_DEV__ !== "undefined" && __SWAPKIT_IS_DEV__ ? "development" : undefined) ||
    "production";

  const release = options?.release || getWidgetRelease();

  const client = new BrowserClient({
    beforeSend(event) {
      if (SKConfig.get("envs").isDev || isDevHost()) event.environment = "development";
      return sanitizeEvent(event) as typeof event;
    },
    dsn,
    environment,
    integrations: [
      breadcrumbsIntegration(),
      dedupeIntegration(),
      functionToStringIntegration(),
      globalHandlersIntegration(),
      linkedErrorsIntegration(),
    ],
    release,
    sampleRate: options?.sampleRate ?? 1.0,
    stackParser: defaultStackParser,
    transport: makeFetchTransport,
  });

  const scope = new Scope();
  scope.setClient(client);
  client.init();

  scope.setTag("package", "@swapkit/ui");
  const pageHost = globalThis.location?.hostname;
  if (pageHost) scope.setTag("page_host", pageHost);

  widgetScope = scope;
  addFetchInstrumentationHandler(reportRateLimit);
}

const rateLimitedHosts = new Set<string>();

function reportRateLimit({ fetchData, response }: HandlerDataFetch) {
  if (response?.status !== 429 || !widgetScope) return;
  const { hostname, origin } = new URL(fetchData.url, globalThis.location?.href);
  if (origin === globalThis.location?.origin || /(^|\.)swapkit\.dev$/.test(hostname)) return;
  if (rateLimitedHosts.has(hostname)) return;
  rateLimitedHosts.add(hostname);

  const eventScope = new Scope();
  eventScope.setClient(widgetScope.getClient());
  eventScope.setTag("package", "@swapkit/ui");
  eventScope.setTag("host", hostname);
  eventScope.setFingerprint(["rate-limited", hostname]);
  eventScope.captureMessage(`Rate limited (HTTP 429): ${hostname}`, "warning");
}

let invalidApiKeyReported = false;

// Integrator setup problem, not a widget bug: one warning per page load instead of one error per request
function reportInvalidApiKey(endpoint: string | undefined) {
  if (invalidApiKeyReported || !widgetScope) return;
  invalidApiKeyReported = true;

  const pageHost = globalThis.location?.hostname ?? "unknown";
  const eventScope = new Scope();
  eventScope.setClient(widgetScope.getClient());
  eventScope.setTag("package", "@swapkit/ui");
  eventScope.setTag("page_host", pageHost);
  if (endpoint) eventScope.setTag("endpoint", endpoint);
  eventScope.setFingerprint(["invalid-api-key", pageHost]);
  eventScope.captureMessage(`Invalid SwapKit API key: ${pageHost}`, "warning");
}

function getScope(): Scope | null {
  if (telemetryDisabled) return null;
  if (!widgetScope) initSentry();
  return widgetScope;
}

const capturedErrors = new WeakMap<Error, Set<string>>();

export function isErrorCaptured(error: unknown, category?: string) {
  if (!(error instanceof Error)) return false;
  const categories = capturedErrors.get(error);
  if (!categories) return false;
  return category ? categories.has(category) : true;
}

export function captureWidgetError(
  error: unknown,
  context: {
    category: "ui" | "api" | "wallet" | "transaction" | "data";
    tags?: Record<string, string>;
    extra?: Record<string, unknown>;
  },
) {
  if (error instanceof Error) {
    const existing = capturedErrors.get(error);
    if (existing) {
      if (existing.has(context.category)) return;
      existing.add(context.category);
    } else {
      capturedErrors.set(error, new Set([context.category]));
    }
  }

  const scope = getScope();
  if (!scope) return;

  if (isExpectedWalletError(error)) return;
  if (isInvalidApiKey(error)) return reportInvalidApiKey(context.tags?.endpoint);

  // Fork the scope so per-event tags/extra don't leak into subsequent events
  const eventScope = scope.clone();
  eventScope.setTag("category", context.category);

  if (context.tags) {
    for (const [key, value] of Object.entries(context.tags)) {
      eventScope.setTag(key, value);
    }
  }

  if (context.extra) {
    for (const [key, value] of Object.entries(context.extra)) {
      eventScope.setExtra(key, value);
    }
  }

  const causes = getErrorCauses(error);
  if (causes.length) eventScope.setExtra("causes", causes);

  eventScope.captureException(
    error instanceof Error ? error : new Error(describeError(error) ?? causes[0] ?? String(error)),
  );
}

export function setSentryContext(ctx: {
  walletType?: string;
  connectedChains?: string[];
  currentProvider?: string;
  routeId?: string;
}) {
  const scope = getScope();
  if (!scope) return;

  scope.setContext("swapkit", ctx);

  for (const [key, value] of Object.entries(ctx)) {
    if (value !== undefined) {
      scope.setTag(key, String(value));
    }
  }
}

export function addSentryBreadcrumb(message: string, category: string, data?: Record<string, unknown>) {
  const scope = getScope();
  if (!scope) return;
  scope.addBreadcrumb({ category, data, level: "info", message });
}
