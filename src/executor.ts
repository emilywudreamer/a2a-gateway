import { Task } from "./types";
import { taskStore } from "./task-store";
import { audit } from "./audit";
import { execSync } from "child_process";

const OPENCLAW_API = process.env.OPENCLAW_API || "http://127.0.0.1:15833";

/**
 * Execute a task by calling the local OpenClaw Gateway API or falling back to shell.
 * Updates task status through its lifecycle.
 */
export async function executeTask(task: Task): Promise<Task> {
  taskStore.update(task.id, { status: "working" });
  audit({ action: "task.working", sender: task.sender.name, receiver: task.receiver.name, taskId: task.id, status: "working" });

  const prompt = task.messages
    .filter((m) => m.role === "user")
    .flatMap((m) => m.parts.filter((p) => p.type === "text").map((p) => p.text))
    .join("\n");

  try {
    // Try OpenClaw REST API first
    const result = await tryOpenClawAPI(prompt, task.id);
    const updated = taskStore.update(task.id, {
      status: "completed",
      artifacts: [{
        id: `artifact-${task.id}`,
        name: "result",
        parts: [{ type: "text", text: result }],
        metadata: {},
      }],
    });
    audit({ action: "task.completed", sender: task.sender.name, receiver: task.receiver.name, taskId: task.id, status: "completed" });
    return updated!;
  } catch (err: any) {
    const updated = taskStore.update(task.id, {
      status: "failed",
      metadata: { ...task.metadata, error: err.message },
    });
    audit({ action: "task.failed", sender: task.sender.name, receiver: task.receiver.name, taskId: task.id, status: "failed", details: err.message });
    return updated!;
  }
}

async function tryOpenClawAPI(prompt: string, taskId: string): Promise<string> {
  try {
    // Try REST API
    const resp = await fetch(`${OPENCLAW_API}/api/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: prompt, label: `a2a-task-${taskId}` }),
    });
    if (resp.ok) {
      const data = await resp.json();
      return typeof data === "string" ? data : JSON.stringify(data);
    }
  } catch { /* fall through */ }

  // Fallback: shell execution
  return shellExec(prompt);
}

function shellExec(prompt: string): string {
  // Simple: run the prompt as a shell command if it looks like one, otherwise echo it
  const isCommand = /^(ls|cat|echo|node|npm|git|curl|pwd|cd|mkdir|touch)\b/.test(prompt.trim());
  if (isCommand) {
    return execSync(prompt.trim(), { encoding: "utf-8", timeout: 30_000 }).trim();
  }
  return `Task received: "${prompt.slice(0, 200)}" — no automatic executor matched. Requires manual handling.`;
}
