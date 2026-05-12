/**
 * Sliding-window rate limiter — 60 requests per minute per sender.
 */
import { Request, Response, NextFunction } from "express";

interface WindowEntry {
  timestamps: number[];
}

const windows = new Map<string, WindowEntry>();
const WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS = 60;

// Cleanup stale entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of windows) {
    entry.timestamps = entry.timestamps.filter((t) => now - t < WINDOW_MS);
    if (entry.timestamps.length === 0) windows.delete(key);
  }
}, 300_000);

function getSenderKey(req: Request): string {
  // Use agent name from JWT if available, otherwise IP
  const agent = (req as any).agent?.agent;
  if (agent) return `agent:${agent}`;
  return `ip:${req.ip || req.socket.remoteAddress || "unknown"}`;
}

export function rateLimiter(req: Request, res: Response, next: NextFunction): void {
  const key = getSenderKey(req);
  const now = Date.now();

  let entry = windows.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    windows.set(key, entry);
  }

  // Remove timestamps outside the window
  entry.timestamps = entry.timestamps.filter((t) => now - t < WINDOW_MS);

  if (entry.timestamps.length >= MAX_REQUESTS) {
    res.status(429).json({
      error: "Rate limit exceeded",
      retryAfterMs: WINDOW_MS - (now - entry.timestamps[0]),
    });
    return;
  }

  entry.timestamps.push(now);
  next();
}
