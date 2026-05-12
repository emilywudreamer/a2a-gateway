// A2A Protocol Types — aligned with Google A2A spec

export interface AgentCard {
  name: string;
  description: string;
  url: string;
  version: string;
  capabilities: {
    skills: SkillInfo[];
    tools: string[];
    streaming: boolean;
  };
  authentication: {
    schemes: string[];
  };
  defaultInputModes: string[];
  defaultOutputModes: string[];
}

export interface SkillInfo {
  id: string;
  name: string;
  description: string;
  tags: string[];
}

export interface AgentRef {
  name: string;
  url: string;
}

export interface Message {
  role: "user" | "agent";
  parts: Part[];
  timestamp: string;
}

export interface Part {
  type: "text" | "file" | "data";
  text?: string;
  mimeType?: string;
  data?: unknown;
}

export interface Artifact {
  id: string;
  name: string;
  parts: Part[];
  metadata: Record<string, unknown>;
}

export interface Task {
  id: string;
  status: TaskStatus;
  sender: AgentRef;
  receiver: AgentRef;
  messages: Message[];
  artifacts: Artifact[];
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type TaskStatus =
  | "submitted"
  | "working"
  | "input-required"
  | "completed"
  | "failed"
  | "cancelled";

export interface A2AConfig {
  enabled: boolean;
  agentName: string;
  agentDescription: string;
  port: number;
  authSecret: string;
}

export interface RegistryEntry {
  name: string;
  url: string;
  description: string;
  registeredAt: string;
  card?: AgentCard;
}
