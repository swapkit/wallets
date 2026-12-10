"use client";

import { useCallback, useEffect, useState } from "react";
import { SWAPKIT_WIDGET_TOASTER_ID, toast } from "../components/ui/sonner";

export function useCopyToClipboard(value: string, { errorMessage = "Failed to copy", resetAfterMs = 2000 } = {}) {
  const [copiedAt, setCopiedAt] = useState(0);

  useEffect(() => {
    if (!copiedAt) return;
    const timer = setTimeout(() => setCopiedAt(0), resetAfterMs);
    return () => clearTimeout(timer);
  }, [copiedAt, resetAfterMs]);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedAt(Date.now());
    } catch {
      setCopiedAt(0);
      toast.error(errorMessage, { toasterId: SWAPKIT_WIDGET_TOASTER_ID });
    }
  }, [value, errorMessage]);

  return { copied: copiedAt > 0, copy };
}
