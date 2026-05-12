import { Router } from "express";
import { AgentCard, A2AConfig } from "./types";
import { loadOpenClawSkills } from "./config";

export function buildAgentCard(config: A2AConfig, baseUrl: string): AgentCard {
  const skills = loadOpenClawSkills().map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    tags: [s.id],
  }));

  return {
    name: config.agentName,
    description: config.agentDescription,
    url: baseUrl,
    version: "0.1.0",
    capabilities: {
      skills,
      tools: ["exec", "read", "write", "message", "tavily_search"],
      streaming: false,
    },
    authentication: {
      schemes: ["bearer"],
    },
    defaultInputModes: ["text/plain"],
    defaultOutputModes: ["text/plain"],
  };
}

export function agentCardRouter(config: A2AConfig): Router {
  const router = Router();
  router.get("/.well-known/agent.json", (_req, res) => {
    const baseUrl = `http://localhost:${config.port}`;
    res.json(buildAgentCard(config, baseUrl));
  });
  return router;
}
