import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { loadConfig } from "./config";

const config = loadConfig();
const SECRET = config.authSecret;
const TOKEN_EXPIRY = "24h";

export function signToken(payload: { agent: string; [k: string]: unknown }): string {
  return jwt.sign(payload, SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): jwt.JwtPayload {
  return jwt.verify(token, SECRET) as jwt.JwtPayload;
}

/** Express middleware — requires Bearer token on all matched routes */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing or invalid Authorization header" });
    return;
  }
  try {
    const decoded = verifyToken(header.slice(7));
    (req as any).agent = decoded;
    next();
  } catch (err: any) {
    res.status(401).json({ error: "Invalid token", details: err.message });
  }
}

/** Convenience: issue a token endpoint (POST /a2a/auth/token) */
export function authRouter() {
  const { Router } = require("express");
  const router = Router();

  router.post("/a2a/auth/token", (req: Request, res: Response) => {
    const { agent, secret } = req.body || {};
    if (secret !== SECRET) {
      res.status(403).json({ error: "Invalid secret" });
      return;
    }
    const token = signToken({ agent: agent || "anonymous" });
    res.json({ token, expiresIn: TOKEN_EXPIRY });
  });

  return router;
}
