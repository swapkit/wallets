import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Named after its process, so what a killed run leaves behind can be told apart from a run in progress
const FOLDER = /^swapkit-e2e-(\d+)-/;

export function createTempFolder(name: string) {
  return mkdtempSync(join(tmpdir(), `swapkit-e2e-${process.pid}-${name}-`));
}

export function removeFolder(path: string) {
  rmSync(path, { force: true, maxRetries: 5, recursive: true, retryDelay: 200 });
}

function isRunning(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function removeAbandonedFolders() {
  for (const name of readdirSync(tmpdir())) {
    const pid = FOLDER.exec(name)?.[1];
    if (pid && !isRunning(Number(pid))) removeFolder(join(tmpdir(), name));
  }
}
