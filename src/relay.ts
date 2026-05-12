/**
 * Cross-instance relay — forward tasks to remote agents via A2A protocol.
 */
import { Task, Message } from "./types";
import { signToken } from "./auth";
import { audit } from "./audit";

export interface TaskSendRequest {
  message?: string;
  messages?: Message[];
  sender?: { name: string; url: string };
  metadata?: Record<string, unknown>;
}

interface RelayOptions {
  /** Max retry attempts (default 3) */
  maxRetries?: number;
  /** Request timeout in ms (default 60000) */
  timeoutMs?: number;
}

const DEFAULT_OPTIONS: Required<RelayOptions> = {
  maxRetries: 3,
  timeoutMs: 60_000,
};

/**
 * Relay a task to a remote agent via POST /a2a/tasks/send.
 * Uses JWT auth + exponential backoff retries.
 */
export async function relayTask(
  targetAgentUrl: string,
  task: TaskSendRequest,
  options?: RelayOptions
): Promise<Task> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const url = `${targetAgentUrl.replace(/\/+$/, "")}/a2a/tasks/send`;
  const token = signToken({ agent: task.sender?.name || "relay" });

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    if (attempt > 0) {
      // Exponential backoff: 1s, 2s, 4s
      const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10_000);
      await sleep(delay);
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), opts.timeoutMs);

      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(task),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(`Remote agent returned ${res.status}: ${body}`);
      }

      const result = (await res.json()) as Task;

      audit({
        action: "relay.success",
        sender: task.sender?.name || "unknown",
        receiver: targetAgentUrl,
        taskId: result.id,
        status: result.status,
      });

      return result;
    } catch (err: any) {
      lastError = err;
      audit({
        action: "relay.retry",
        sender: task.sender?.name || "unknown",
        receiver: targetAgentUrl,
        taskId: "pending",
        status: `attempt ${attempt + 1}/${opts.maxRetries + 1} failed: ${err.message}`,
      });
    }
  }

  audit({
    action: "relay.failed",
    sender: task.sender?.name || "unknown",
    receiver: targetAgentUrl,
    taskId: "none",
    status: lastError?.message || "unknown error",
  });

  throw new Error(
    `Relay to ${targetAgentUrl} failed after ${opts.maxRetries + 1} attempts: ${lastError?.message}`
  );
}

/**
 * Look up an agent's URL from the local registry file.
 */
export function resolveAgentUrl(agentName: string): string | null {
  try {
    const fs = require("fs");
    const path = require("path");
    const registryPath = path.join(
      process.env.HOME || "/root",
      ".openclaw/a2a-registry.json"
    );
    if (!fs.existsSync(registryPath)) return null;
    const entries = JSON.parse(fs.readFileSync(registryPath, "utf-8"));
    const match = entries.find(
      (e: any) => e.name === agentName || e.url === agentName
    );
    return match?.url || null;
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
