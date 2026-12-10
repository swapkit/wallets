// Compile-time constants for every package build. __SWAPKIT_VERSION__ is read by
// @swapkit/ui's Sentry setup to tag errors with the published version; packages
// that never reference it are unaffected.
export function buildDefines({ isDebug, version }: { isDebug: boolean; version: string | undefined }) {
  if (!version) throw new Error("package.json has no version to define as __SWAPKIT_VERSION__");

  return {
    __SWAPKIT_VERSION__: JSON.stringify(version),
    "process.env.NODE_ENV": JSON.stringify(isDebug ? "development" : "production"),
  };
}
