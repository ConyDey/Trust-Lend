type Level = "info" | "warn" | "error";

export function createLogger(service: string) {
  const write = (level: Level, msg: string, extra: Record<string, unknown> = {}) =>
    console.log(JSON.stringify({ time: new Date().toISOString(), level, service, msg, ...extra }));
  return {
    info: (msg: string, extra?: Record<string, unknown>) => write("info", msg, extra),
    warn: (msg: string, extra?: Record<string, unknown>) => write("warn", msg, extra),
    error: (msg: string, extra?: Record<string, unknown>) => write("error", msg, extra),
  };
}