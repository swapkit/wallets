import { describe, expect, test } from "bun:test";
import { isStudioPreviewHost } from "../node-env";

describe("isStudioPreviewHost", () => {
  test("matches the Cloud Run tag URL of a PR preview", () => {
    expect(isStudioPreviewHost("pr-42---widget-studio-preview-123456789012.us-central1.run.app")).toBe(true);
  });

  test("rejects production, dev and unrelated Cloud Run hosts", () => {
    for (const hostname of [
      "widget.swapkit.dev",
      "widget-dev.swapkit.dev",
      "widget-studio-preview-123456789012.us-central1.run.app",
      "pr-42---other-service-123456789012.us-central1.run.app",
      "pr-42---widget-studio-preview-123456789012.us-central1.run.app.evil.com",
    ]) {
      expect(isStudioPreviewHost(hostname)).toBe(false);
    }
  });
});
