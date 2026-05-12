import express from "express";
import cors from "cors";
import { loadConfig } from "./config";
import { agentCardRouter } from "./agent-card";
import { discoveryRouter } from "./discovery";

const config = loadConfig();
const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", agent: config.agentName, version: "0.1.0" });
});

// Agent Card
app.use(agentCardRouter(config));

// Discovery Registry
app.use(discoveryRouter());

app.listen(config.port, () => {
  console.log(`🚀 A2A Gateway [${config.agentName}] running on port ${config.port}`);
  console.log(`   Agent Card: http://localhost:${config.port}/.well-known/agent.json`);
  console.log(`   Registry:   http://localhost:${config.port}/a2a/registry/agents`);
});

export default app;
