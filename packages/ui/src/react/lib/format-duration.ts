import { plural } from "./limit-orders/expiry";

const MINUTE = 60;
const HOUR = 60 * MINUTE;

export function formatDuration(seconds: number) {
  const wholeSeconds = Math.round(seconds);
  if (wholeSeconds <= 0) return null;
  if (wholeSeconds < MINUTE) return plural(wholeSeconds, "second");

  const minutes = Math.round(seconds / MINUTE);
  if (minutes < 60) return plural(minutes, "minute");

  const hours = Math.round(seconds / HOUR);
  if (hours < 24) return plural(hours, "hour");

  const days = plural(Math.floor(hours / 24), "day");
  const leftoverHours = hours % 24;
  return leftoverHours ? `${days}, ${plural(leftoverHours, "hour")}` : days;
}
