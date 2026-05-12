import { Router, Request, Response } from "express";
import { v4 as uuid } from "uuid";
import { Task, Message } from "./types";
import { taskStore } from "./task-store";
import { executeTask } from "./executor";
import { audit } from "./audit";
import { loadConfig } from "./config";
import { relayTask, resolveAgentUrl } from "./relay";

const config = loadConfig();

export function taskRouter(): Router {
  const router = Router();

  // Run periodic cleanup
  setInterval(() => taskStore.cleanup(), 3600_000);

  /** POST /a2a/tasks/send — synchronous task execution with auto-routing */
  router.post("/a2a/tasks/send", async (req: Request, res: Response) => {
    try {
      const { receiver } = req.body || {};

      // If receiver is specified and not local, relay to remote agent
      if (receiver?.name && receiver.name !== config.agentName) {
        const targetUrl = receiver.url || resolveAgentUrl(receiver.name);
        if (!targetUrl) {
          res.status(404).json({ error: `Unknown remote agent: ${receiver.name}` });
          return;
        }

        audit({
          action: "task.relay",
          sender: req.body.sender?.name || "unknown",
          receiver: receiver.name,
          taskId: "pending",
          status: `relaying to ${targetUrl}`,
        });

        const result = await relayTask(targetUrl, req.body);
        res.json(result);
        return;
      }

      // Local execution
      const task = createTaskFromRequest(req);
      audit({ action: "task.send", sender: task.sender.name, receiver: task.receiver.name, taskId: task.id, status: "submitted" });

      const result = await executeTask(task);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  /** POST /a2a/tasks/sendSubscribe — SSE streaming */
  router.post("/a2a/tasks/sendSubscribe", async (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    try {
      const task = createTaskFromRequest(req);
      audit({ action: "task.sendSubscribe", sender: task.sender.name, receiver: task.receiver.name, taskId: task.id, status: "submitted" });

      res.write(`data: ${JSON.stringify({ id: task.id, status: "submitted" })}\n\n`);

      const result = await executeTask(task);
      res.write(`data: ${JSON.stringify(result)}\n\n`);
      res.write("data: [DONE]\n\n");
    } catch (err: any) {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    }
    res.end();
  });

  /** GET /a2a/tasks/:id — query task */
  router.get("/a2a/tasks/:id", (req: Request, res: Response) => {
    const task = taskStore.get(req.params.id);
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    res.json(task);
  });

  /** GET /a2a/tasks — list tasks */
  router.get("/a2a/tasks", (req: Request, res: Response) => {
    const status = req.query.status as string | undefined;
    res.json(taskStore.list(status as any));
  });

  /** POST /a2a/tasks/:id/cancel — cancel task */
  router.post("/a2a/tasks/:id/cancel", (req: Request, res: Response) => {
    const task = taskStore.get(req.params.id);
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    if (task.status === "completed" || task.status === "failed") {
      res.status(400).json({ error: `Cannot cancel task in ${task.status} state` }); return;
    }
    const updated = taskStore.update(task.id, { status: "cancelled" });
    audit({ action: "task.cancel", sender: task.sender.name, receiver: task.receiver.name, taskId: task.id, status: "cancelled" });
    res.json(updated);
  });

  return router;
}

function createTaskFromRequest(req: Request): Task {
  const { message, messages, sender } = req.body || {};
  const agentInfo = (req as any).agent || {};

  const taskMessages: Message[] = messages || [{
    role: "user" as const,
    parts: [{ type: "text" as const, text: message || "" }],
    timestamp: new Date().toISOString(),
  }];

  const task: Task = {
    id: uuid(),
    status: "submitted",
    sender: { name: sender?.name || agentInfo.agent || "unknown", url: sender?.url || "" },
    receiver: { name: config.agentName, url: `http://localhost:${config.port}` },
    messages: taskMessages,
    artifacts: [],
    metadata: req.body.metadata || {},
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return taskStore.create(task);
}
