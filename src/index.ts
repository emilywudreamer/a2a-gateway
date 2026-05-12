import express from "express";
import cors from "cors";
import { loadConfig } from "./config";
import { agentCardRouter } from "./agent-card";
import { discoveryRouter } from "./discovery";
import { authMiddleware, authRouter } from "./auth";
import { taskRouter } from "./task-router";

const config = loadConfig();
const app = express();

app.use(cors());
app.use(express.json());

// Health check (public)
app.get("/health", (_req, res) => {
  res.json({ status: "ok", agent: config.agentName, version: "0.2.0" });
});

// Agent Card (public)
app.use(agentCardRouter(config));

// Auth token endpoint (public — needs secret in body)
app.use(authRouter());

// Discovery Registry (public)
app.use(discoveryRouter());

// === Authenticated routes ===
app.use("/a2a/tasks", authMiddleware);
app.use(taskRouter());

app.listen(config.port, () => {
  console.log(`🚀 A2A Gateway [${config.agentName}] v0.2.0 on port ${config.port}`);
  console.log(`   Agent Card:  http://localhost:${config.port}/.well-known/agent.json`);
  console.log(`   Registry:    http://localhost:${config.port}/a2a/registry/agents`);
  console.log(`   Tasks API:   http://localhost:${config.port}/a2a/tasks (auth required)`);
});

export default app;
