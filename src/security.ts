/**
 * Security enhancements — IP whitelist, request signing, field sanitization.
 */
import { Request, Response, NextFunction } from "express";
import * as crypto from "crypto";

// ── IP Whitelist ──

let ipWhitelist: Set<string> | null = null;

/**
 * Load IP whitelist from config. Pass null to disable.
 */
export function setIpWhitelist(ips: string[] | null): void {
  ipWhitelist = ips ? new Set(ips) : null;
}

export function ipWhitelistMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!ipWhitelist) return next(); // disabled
  const clientIp = req.ip || req.socket.remoteAddress || "";
  // Normalize IPv6-mapped IPv4
  const normalized = clientIp.replace(/^::ffff:/, "");
  if (ipWhitelist.has(normalized) || ipWhitelist.has(clientIp)) {
    return next();
  }
  res.status(403).json({ error: "IP not allowed" });
}

// ── Request Signature Verification ──

const SIGNATURE_HEADER = "x-a2a-signature";
const TIMESTAMP_HEADER = "x-a2a-timestamp";
const MAX_CLOCK_SKEW_MS = 300_000; // 5 minutes

/**
 * Verify HMAC-SHA256 request signature.
 * Signature = HMAC-SHA256(secret, timestamp + "." + body)
 */
export function verifySignatureMiddleware(secret: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const signature = req.headers[SIGNATURE_HEADER] as string;
    const timestamp = req.headers[TIMESTAMP_HEADER] as string;

    // Signature is optional — skip if not provided
    if (!signature) return next();

    if (!timestamp) {
      res.status(400).json({ error: "Missing x-a2a-timestamp header" });
      return;
    }

    // Check clock skew
    const ts = parseInt(timestamp, 10);
    if (isNaN(ts) || Math.abs(Date.now() - ts) > MAX_CLOCK_SKEW_MS) {
      res.status(400).json({ error: "Request timestamp too old or invalid" });
      return;
    }

    // Compute expected signature
    const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body || "");
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${timestamp}.${body}`)
      .digest("hex");

    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      res.status(401).json({ error: "Invalid request signature" });
      return;
    }

    next();
  };
}

/**
 * Sign an outgoing request body.
 */
export function signRequest(secret: string, body: string): { signature: string; timestamp: string } {
  const timestamp = Date.now().toString();
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return { signature, timestamp };
}

// ── Sensitive Field Sanitization ──

const SENSITIVE_PATTERNS = [
  /token/i, /secret/i, /password/i, /apikey/i, /api_key/i,
  /authorization/i, /credential/i, /private_key/i,
];

/**
 * Sanitize an object for audit logging — mask sensitive fields.
 */
export function sanitizeForAudit(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (SENSITIVE_PATTERNS.some((p) => p.test(key))) {
      result[key] = "***REDACTED***";
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      result[key] = sanitizeForAudit(value as Record<string, unknown>);
    } else {
      result[key] = value;
    }
  }
  return result;
}
