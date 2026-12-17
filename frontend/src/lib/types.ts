// TypeScript mirrors of the FastAPI backend's data shapes. These are the
// contract between frontend and backend: every component that touches API
// data imports its types from here, never redeclares them.
//
// SOURCE OF TRUTH: backend/knowledge_base.py (Skill) and backend/main.py
// (request/response models). If you change a field there, change it here.
//
// WHY hand-written instead of generated from FastAPI's OpenAPI schema: five
// small types don't justify a codegen step in the build. The upgrade path is
// `openapi-typescript http://localhost:8000/openapi.json` if this grows.

// WHY string-literal unions instead of plain `string`: the compiler can then
// check exhaustiveness (e.g. a switch over `level` that forgets "advanced" is
// a type error), and editors autocomplete the valid values.
// ALTERNATIVE: TypeScript `enum` — adds runtime code and is awkward to compare
// with raw JSON strings; literal unions are zero-cost and match JSON exactly.
export type SkillLevel = "beginner" | "intermediate" | "advanced";

export type SkillCategory =
  | "Programming Language"
  | "Backend"
  | "Frontend Framework"
  | "Full-Stack Framework"
  | "Database"
  | "AI/ML"
  | "AI/ML Infrastructure"
  | "DevOps"
  | "Cloud"
  | "Developer Tool"
  | "Software Engineering"
  | "Computer Science";

/** One entry in the curated knowledge base. Mirrors `Skill` TypedDict. */
export interface Skill {
  // WHY snake_case field names in TypeScript: they match the JSON exactly, so
  // no mapping layer is needed. Converting to camelCase would mean a
  // transform function on every response — more code, more places to drift.
  id: string;
  name: string;
  category: SkillCategory;
  description: string;
  level: SkillLevel;
  estimated_weeks: number;
  /** Skill IDs that should be learned first. */
  prerequisites: string[];
  /** Skill IDs this one unlocks. */
  leads_to: string[];
  use_cases: string[];
  resources: string[];
  job_relevance: string;
}

/**
 * Who said a chat message. Deliberately excludes "system": the backend owns
 * the system prompt and rejects client-sent system messages with a 422.
 */
export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface ChatRequest {
  message: string;
  /** Prior turns, oldest first. Omit for a fresh conversation. */
  history?: ChatMessage[];
}

export interface ChatResponse {
  response: string;
  /** IDs of the skills retrieved as RAG context for this answer. */
  sources: string[];
  /** True if served from the backend's similarity cache (no LLM call). */
  cached: boolean;
}

export interface SearchRequest {
  query: string;
  /** How many skills to return. Backend default is 4. */
  top_k?: number;
}

export interface HealthResponse {
  status: string;
}
