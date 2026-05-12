import { Router } from "express";
import { RegistryEntry } from "./types";
import * as fs from "fs";
import * as path from "path";

const REGISTRY_PATH = path.join(
  process.env.HOME || "/root",
  ".openclaw/a2a-registry.json"
);

function loadRegistry(): RegistryEntry[] {
  try {
    if (fs.existsSync(REGISTRY_PATH)) {
      return JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf-8"));
    }
  } catch { /* ignore */ }
  return [];
}

function saveRegistry(entries: RegistryEntry[]): void {
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(entries, null, 2));
}

export function discoveryRouter(): Router {
  const router = Router();

  // List all registered agents
  router.get("/a2a/registry/agents", (_req, res) => {
    res.json(loadRegistry());
  });

  // Register an agent
  router.post("/a2a/registry/register", (req, res) => {
    const { name, url, description, card } = req.body;
    if (!name || !url) {
      return res.status(400).json({ error: "name and url are required" });
    }

    const entries = loadRegistry();
    const existing = entries.findIndex((e) => e.name === name);
    const entry: RegistryEntry = {
      name,
      url,
      description: description || "",
      registeredAt: new Date().toISOString(),
      card,
    };

    if (existing >= 0) {
      entries[existing] = entry;
    } else {
      entries.push(entry);
    }

    saveRegistry(entries);
    res.status(201).json(entry);
  });

  // Remove an agent
  router.delete("/a2a/registry/agents/:name", (req, res) => {
    const entries = loadRegistry();
    const filtered = entries.filter((e) => e.name !== req.params.name);
    if (filtered.length === entries.length) {
      return res.status(404).json({ error: "agent not found" });
    }
    saveRegistry(filtered);
    res.status(204).send();
  });

  return router;
}
