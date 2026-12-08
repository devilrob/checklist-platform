import { pino, type Logger } from 'pino';

export type { Logger };

export function createLogger(level: string): Logger {
  return pino({
    level,
    redact: ['password', '*.password', 'newPassword', '*.newPassword', 'req.headers.cookie', 'req.headers["x-csrf-token"]'],
  });
}
