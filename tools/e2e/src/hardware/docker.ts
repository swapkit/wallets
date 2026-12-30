import { execFileSync } from "node:child_process";

// Values in `env` reach the container without showing up in the process list
export function startContainer(name: string, args: string[], env: Record<string, string> = {}) {
  removeContainer(name);
  const names = Object.keys(env).flatMap((key) => ["-e", key]);
  execFileSync("docker", ["run", "--rm", "-d", "--name", name, ...names, ...args], {
    env: { ...process.env, ...env },
    stdio: "pipe",
  });
}

export function removeContainer(name: string) {
  try {
    execFileSync("docker", ["rm", "-f", name], { stdio: "pipe" });
  } catch {
    // It was not running
  }
}

export function hasDocker() {
  try {
    execFileSync("docker", ["info"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}
