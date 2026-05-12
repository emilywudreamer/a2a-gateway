import { A2AConfig } from "./types";
import * as fs from "fs";
import * as path from "path";

const DEFAULT_CONFIG: A2AConfig = {
  enabled: true,
  agentName: "厉飞雨",
  agentDescription: "Emily 的全能 AI 助手",
  port: 3004,
  authSecret: process.env.A2A_AUTH_SECRET || "change-me-in-production",
};

export function loadConfig(): A2AConfig {
  // Try reading from openclaw workspace config
  const configPaths = [
    path.join(process.env.HOME || "/root", ".openclaw/a2a-config.json"),
    path.join(__dirname, "../a2a-config.json"),
  ];

  for (const p of configPaths) {
    try {
      if (fs.existsSync(p)) {
        const raw = JSON.parse(fs.readFileSync(p, "utf-8"));
        return { ...DEFAULT_CONFIG, ...raw.a2a, ...(raw.a2a ? {} : raw) };
      }
    } catch {
      // ignore
    }
  }

  return DEFAULT_CONFIG;
}

/** Read OpenClaw skills list from the workspace */
export function loadOpenClawSkills(): { id: string; name: string; description: string }[] {
  try {
    const skillsDir = path.join(process.env.HOME || "/root", ".openclaw/workspace/skills");
    if (!fs.existsSync(skillsDir)) return [];
    return fs.readdirSync(skillsDir)
      .filter((d) => fs.statSync(path.join(skillsDir, d)).isDirectory())
      .map((d) => ({ id: d, name: d, description: `Skill: ${d}` }));
  } catch {
    return [];
  }
}
