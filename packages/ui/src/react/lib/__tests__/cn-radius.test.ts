import { describe, expect, test } from "bun:test";

import { cn } from "../../../lib/utils";

describe("cn with the named radius keys", () => {
  test("lets a named radius replace a preset one", () => {
    expect(cn("sk-ui-rounded-md", "sk-ui-rounded-control")).toBe("sk-ui-rounded-control");
    expect(cn("sk-ui-rounded-lg", "sk-ui-rounded-card")).toBe("sk-ui-rounded-card");
  });
});
