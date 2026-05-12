import * as fs from "fs";
import * as path from "path";

const AUDIT_PATH = path.join(process.env.HOME || "/root", ".openclaw/a2a-audit.jsonl");

export interface AuditEntry {
  timestamp: string;
  action: string;
  sender: string;
  receiver: string;
  taskId?: string;
  status?: string;
  details?: string;
}

export function audit(entry: Omit<AuditEntry, "timestamp">): void {
  const line: AuditEntry = { timestamp: new Date().toISOString(), ...entry };
  try {
    fs.mkdirSync(path.dirname(AUDIT_PATH), { recursive: true });
    fs.appendFileSync(AUDIT_PATH, JSON.stringify(line) + "\n");
  } catch (e) {
    console.error("Audit write error:", e);
  }
}
