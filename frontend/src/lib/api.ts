// Typed client for the FastAPI backend. This is the ONLY module that calls
// fetch() against the API — components import these functions instead, so
// the base URL, headers, timeout, and error handling live in one place.

import type {
  ChatMessage,
  ChatRequest,
  ChatResponse,
  HealthResponse,
  SearchRequest,
  Skill,
} from "@/lib/types";

// WHY a localhost fallback: `npm run dev` works with zero setup against a
// locally running backend. In production (Step 14) Vercel sets the real
// Render URL. NEXT_PUBLIC_ vars are inlined at build time, so changing it on
// Vercel requires a redeploy — a common gotcha worth knowing.
// WHY strip trailing slashes: "https://x.onrender.com/" + "/skills" would
// otherwise produce a double slash that some hosts treat as a different path.
const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/+$/, "");

// WHY 60s: Render's free tier sleeps after 15 min idle and takes ~30s to
// wake, plus /chat waits on the LLM. A tighter timeout would fail the first
// request of nearly every session.
// ALTERNATIVE: no timeout at all — a dead backend would leave the UI
// spinning forever with no error to show.
const DEFAULT_TIMEOUT_MS = 60_000;

/**
 * Any failure talking to the backend. `status` tells the UI what happened:
 * - an HTTP code (404, 422, 500…) when the server responded with an error
 * - 0 when there was no response at all (network down, CORS, timeout)
 *
 * WHY a custom Error subclass: callers can `instanceof ApiError` and branch
 * on `status`, e.g. show "Skill not found" for 404 vs "Backend is waking up,
 * try again" for 0.
 * ALTERNATIVE: return `{ data, error }` objects instead of throwing — avoids
 * try/catch, but every call site must remember to check `error`, and it
 * doesn't compose with React error boundaries.
 */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** FastAPI's error body shape: `{ detail: string }` for HTTPException. */
function extractDetail(body: unknown): string | null {
  // WHY narrow `unknown` step by step: the error body is untrusted JSON, and
  // the project rule is no `any`. Validation errors (422) use a list for
  // `detail`, so we only take it when it's a plain string.
  if (
    typeof body === "object" &&
    body !== null &&
    "detail" in body &&
    typeof body.detail === "string"
  ) {
    return body.detail;
  }
  return null;
}

/**
 * Shared fetch wrapper: base URL, JSON encoding, timeout, error mapping.
 *
 * The generic `T` is the expected response type. NOTE: this is a
 * compile-time promise, not a runtime check — if the backend returns a
 * different shape, TypeScript can't catch it. Zod would close that gap at
 * the cost of a dependency and duplicated schemas.
 */
async function request<T>(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<T> {
  const { method = "GET", body } = init;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      // WHY only set Content-Type when there's a body: a GET with a JSON
      // content-type header triggers an unnecessary CORS preflight request.
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      // WHY AbortSignal.timeout: built-in (no manual AbortController +
      // setTimeout + clearTimeout bookkeeping) and supported in all modern
      // browsers and Node 18+.
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
  } catch (error: unknown) {
    // fetch() only rejects when no HTTP response arrived at all.
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ApiError(
      timedOut
        ? `Request to ${path} timed out after ${DEFAULT_TIMEOUT_MS / 1000}s`
        : `Could not reach the backend at ${API_BASE_URL}`,
      0,
    );
  }

  if (!response.ok) {
    // WHY catch on .json(): an error page from a proxy or a crashed server
    // may be HTML, not JSON. We still want the status code in that case.
    const errorBody: unknown = await response.json().catch(() => null);
    throw new ApiError(
      extractDetail(errorBody) ?? `${method} ${path} failed with ${response.status}`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

// ---------------------------------------------------------------------------
// Endpoint functions — one per backend route.
// ---------------------------------------------------------------------------

/** GET /health — liveness check; also useful to wake a sleeping Render dyno. */
export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/health");
}

/** GET /skills — every skill in the knowledge base. */
export function getSkills(): Promise<Skill[]> {
  return request<Skill[]>("/skills");
}

/** GET /skills/{id} — one skill. Throws ApiError with status 404 if unknown. */
export function getSkill(id: string): Promise<Skill> {
  // WHY encodeURIComponent: IDs are kebab-case today, but an ID coming from
  // a URL param could contain anything — never splice raw input into a path.
  return request<Skill>(`/skills/${encodeURIComponent(id)}`);
}

/** POST /search — semantic search over skills, most relevant first. */
export function searchSkills(query: string, topK?: number): Promise<Skill[]> {
  const body: SearchRequest = { query, top_k: topK };
  return request<Skill[]>("/search", { method: "POST", body });
}

/**
 * POST /chat — RAG-grounded answer from the career advisor.
 * Pass prior turns as `history` so the model has conversation context.
 */
export function sendChat(
  message: string,
  history: ChatMessage[] = [],
): Promise<ChatResponse> {
  const body: ChatRequest = { message, history };
  return request<ChatResponse>("/chat", { method: "POST", body });
}
