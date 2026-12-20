// Chat with the RAG-powered career advisor (POST /chat). Keeps the
// conversation in local state, sends recent turns as `history`, and shows
// which skills each answer was grounded in. Clicking a source chip opens
// that skill's detail panel.

"use client";
// WHY "use client": message state, form events and refs are browser-only.

import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import { ApiError, sendChat } from "@/lib/api";
import type { ChatMessage, ChatRole, Skill } from "@/lib/types";

// WHY cap history: every past turn is re-sent as tokens on each request, and
// Groq's free tier limits tokens per minute. 10 messages (5 exchanges) keeps
// enough context for follow-ups while bounding request size.
// ALTERNATIVE: send everything. Simpler, but cost grows without limit.
const MAX_HISTORY_MESSAGES = 10;

// WHY a client-side limit: a pasted essay would burn free-tier tokens for no
// benefit. The backend should enforce this too; the UI limit is for UX.
const MAX_INPUT_CHARS = 1000;

const STARTER_QUESTIONS = [
  "I know Python. What should I learn next for backend jobs?",
  "How do I get started with AI/ML engineering?",
  "What's a good path to become a full-stack developer?",
  "Which DevOps skills are most in demand?",
];

/** A message as displayed: the API's ChatMessage plus UI-only metadata. */
interface DisplayMessage {
  // WHY a numeric ID: React needs stable keys. Array indexes would break if
  // we ever removed or inserted messages.
  id: number;
  role: ChatRole;
  content: string;
  /** Skill IDs the answer was grounded in (assistant messages only). */
  sources?: string[];
  /** True if the answer came from the backend's similarity cache. */
  cached?: boolean;
}

interface ChatProps {
  /** Every skill by ID, used to show source chips with real names. */
  skillsById: ReadonlyMap<string, Skill>;
  /** Called when a source chip is clicked; opens the detail panel. */
  onSelectSkill: (skill: Skill) => void;
}

export function Chat({ skillsById, onSelectSkill }: ChatProps) {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // WHY useRef for the ID counter: it must persist across renders but
  // changing it shouldn't cause a re-render, which is exactly what refs do.
  const nextId = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  // WHY scroll the message container instead of element.scrollIntoView():
  // scrollIntoView can also scroll the whole page, yanking the user away
  // from wherever they were. Setting scrollTop only moves the chat box.
  useEffect(() => {
    const container = scrollRef.current;
    if (container) container.scrollTop = container.scrollHeight;
  }, [messages.length, isPending, error]);

  /**
   * Ask the backend to answer the LAST message in `conversation` (always a
   * user message). Shared by normal sends and by Retry, so a failed message
   * can be re-sent without being appended twice.
   */
  async function requestReply(conversation: DisplayMessage[]): Promise<void> {
    const question = conversation[conversation.length - 1];
    // Strip UI-only fields: the backend only accepts { role, content }.
    const history: ChatMessage[] = conversation
      .slice(0, -1)
      .slice(-MAX_HISTORY_MESSAGES)
      .map(({ role, content }) => ({ role, content }));

    setIsPending(true);
    setError(null);
    try {
      const reply = await sendChat(question.content, history);
      // WHY the functional update (prev => ...): we're inside an async
      // function, so `messages` from this render's closure may be stale by
      // the time the reply arrives. `prev` is always the latest state.
      setMessages((prev) => [
        ...prev,
        {
          id: nextId.current++,
          role: "assistant",
          content: reply.response,
          sources: reply.sources,
          cached: reply.cached,
        },
      ]);
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 0) {
        setError("Couldn't reach the server. It may still be waking up.");
      } else {
        setError(caught instanceof Error ? caught.message : "Something went wrong.");
      }
    } finally {
      setIsPending(false);
    }
  }

  function send(text: string): void {
    const trimmed = text.trim();
    if (!trimmed || isPending) return;

    // WHY show the user's message before the reply arrives ("optimistic
    // UI"): the chat feels instant. On failure the message stays visible
    // and Retry re-sends it, so nothing the user typed is lost.
    const userMessage: DisplayMessage = {
      id: nextId.current++,
      role: "user",
      content: trimmed,
    };
    const conversation = [...messages, userMessage];
    setMessages(conversation);
    setInput("");
    void requestReply(conversation);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault(); // stop the browser's full-page form submission
    send(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    // Enter sends; Shift+Enter inserts a newline (the usual chat convention).
    // WHY check isComposing: when typing Chinese/Japanese with an input
    // method, Enter confirms the character, and must not send the message.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(input);
    }
  }

  return (
    <section
      aria-label="Career advisor chat"
      className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white
        shadow-sm"
    >
      <header className="border-b border-gray-200 px-5 py-4">
        <h2 className="text-lg font-semibold text-gray-900">Ask the career advisor</h2>
        <p className="text-sm text-gray-500">
          Answers are grounded in the skills knowledge base, with sources shown.
        </p>
      </header>

      {/* WHY aria-live on the log: screen readers announce new replies
          without the user having to move focus. role="log" is the ARIA role
          made for chat transcripts. */}
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        // WHY min(28rem, 55vh): the chat is sticky on desktop, so it must fit
        // inside short laptop screens as well as tall monitors.
        className="flex max-h-[min(28rem,55vh)] min-h-[12rem] flex-col gap-4 overflow-y-auto
          px-5 py-4"
      >
        {messages.length === 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-gray-500">Try one of these:</p>
            <div className="flex flex-wrap gap-2">
              {STARTER_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => send(question)}
                  disabled={isPending}
                  className="rounded-full border border-gray-300 px-3 py-1.5 text-left
                    text-sm text-gray-700 hover:border-indigo-400 hover:bg-indigo-50
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500
                    disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            skillsById={skillsById}
            onSelectSkill={onSelectSkill}
          />
        ))}

        {isPending && (
          <p role="status" className="text-sm italic text-gray-500">
            Thinking…
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-lg border
              border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void requestReply(messages)}
              className="shrink-0 rounded-md bg-rose-600 px-3 py-1 font-medium text-white
                hover:bg-rose-700 focus:outline-none focus-visible:ring-2
                focus-visible:ring-rose-500"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-gray-200 p-3">
        <label htmlFor="chat-input" className="sr-only">
          Your question
        </label>
        <textarea
          id="chat-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={MAX_INPUT_CHARS}
          rows={2}
          placeholder="Ask about skills, learning paths, or careers… (Enter to send)"
          className="flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm
            focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={isPending || input.trim() === ""}
          className="self-end rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium
            text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2
            focus-visible:ring-indigo-500 focus-visible:ring-offset-2
            disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Private helper: one chat bubble, plus sources and cache badge for replies.
// ---------------------------------------------------------------------------

interface MessageBubbleProps {
  message: DisplayMessage;
  skillsById: ReadonlyMap<string, Skill>;
  onSelectSkill: (skill: Skill) => void;
}

function MessageBubble({ message, skillsById, onSelectSkill }: MessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex flex-col gap-2 ${isUser ? "items-end" : "items-start"}`}>
      {/* WHY whitespace-pre-wrap and plain text: keeps the model's line
          breaks and lists readable without a markdown dependency. React
          escapes the text, so the model can't inject HTML.
          ALTERNATIVE: react-markdown, which renders **bold** and lists
          properly, at the cost of a ~40 kB dependency. */}
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${
          isUser ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-900"
        }`}
      >
        {message.content}
      </div>

      {!isUser && (message.sources?.length || message.cached) ? (
        <div className="flex max-w-[85%] flex-wrap items-center gap-1.5 text-xs">
          {message.sources && message.sources.length > 0 && (
            <span className="text-gray-500">Based on:</span>
          )}
          {message.sources?.map((id) => {
            const skill = skillsById.get(id);
            return skill ? (
              <button
                key={id}
                type="button"
                onClick={() => onSelectSkill(skill)}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5
                  text-indigo-700 hover:bg-indigo-100 focus:outline-none
                  focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {skill.name}
              </button>
            ) : (
              <span key={id} className="rounded-full border border-gray-200 px-2 py-0.5 text-gray-500">
                {id}
              </span>
            );
          })}
          {message.cached && (
            // WHY surface the cache: it makes the Step 4 similarity cache
            // visible in a demo. The title attribute explains it on hover.
            <span
              title="Served from the similarity cache: no LLM call was made"
              className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800"
            >
              ⚡ cached
            </span>
          )}
        </div>
      ) : null}
    </div>
  );
}
