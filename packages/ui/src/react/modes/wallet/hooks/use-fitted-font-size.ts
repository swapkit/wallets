"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { AMOUNT_BASE_FONT_SIZE, getAmountFontSize } from "../lib/amount-font-size";

const GAP = 8;
const CARET_ROOM = 2;

export function useFittedFontSize() {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const reservedRef = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState({ fontSize: AMOUNT_BASE_FONT_SIZE, width: 0 });

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const update = () => {
      const naturalWidth = measureRef.current?.getBoundingClientRect().width ?? 0;
      const reserved = (reservedRef.current?.getBoundingClientRect().width ?? 0) + GAP;
      const availableWidth = container.clientWidth - reserved - CARET_ROOM;
      const fontSize = getAmountFontSize({ availableWidth, naturalWidth });
      const width = Math.ceil((naturalWidth * fontSize) / AMOUNT_BASE_FONT_SIZE) + CARET_ROOM;
      setFit((current) => (current.fontSize === fontSize && current.width === width ? current : { fontSize, width }));
    };

    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    for (const element of [container, measureRef.current, reservedRef.current]) {
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);

  return { containerRef, measureRef, reservedRef, ...fit };
}
