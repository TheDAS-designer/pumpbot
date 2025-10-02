/* simple logger with levels */
type LogLevel = "debug" | "info" | "warn" | "error";

const levelToNum: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const envLevel = (process.env.LOG_LEVEL as LogLevel) || "info";
const threshold = levelToNum[envLevel] ?? 20;

function ts(): string {
  return new Date().toISOString();
}

function log(level: LogLevel, message: string, extra?: unknown): void {
  if (levelToNum[level] < threshold) return;
  const base = `[${ts()}] [${level.toUpperCase()}] ${message}`;
  if (extra === undefined) {
    // eslint-disable-next-line no-console
    console.log(base);
  } else {
    // eslint-disable-next-line no-console
    console.log(base, extra);
  }
}

export const logger = {
  debug: (m: string, e?: unknown) => log("debug", m, e),
  info: (m: string, e?: unknown) => log("info", m, e),
  warn: (m: string, e?: unknown) => log("warn", m, e),
  error: (m: string, e?: unknown) => log("error", m, e),
};


