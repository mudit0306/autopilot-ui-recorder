import type { AISelectorDecision, SelectorRankingRequest } from "../shared/types";
import { buildRankingPrompt } from "./promptBuilder";

export interface AIClient {
  rankSelector(request: SelectorRankingRequest): Promise<AISelectorDecision>;
}

interface OllamaGenerateResponse {
  response?: string;
}

interface OllamaAIClientOptions {
  endpoint?: string;
  model?: string;
  timeoutMs?: number;
  cooldownMs?: number;
}

const DEFAULT_OLLAMA_ENDPOINT = (import.meta.env.VITE_OLLAMA_ENDPOINT as string | undefined) ?? "http://127.0.0.1:11434";
const DEFAULT_OLLAMA_MODEL = (import.meta.env.VITE_OLLAMA_MODEL as string | undefined) ?? "llama3.2:latest";
const DEFAULT_OLLAMA_TIMEOUT_MS = Number(import.meta.env.VITE_OLLAMA_TIMEOUT_MS ?? 10000);
const DEFAULT_OLLAMA_COOLDOWN_MS = 15000;

function getRuntimeOrigin(): string {
  const runtime = globalThis as { location?: { origin?: string } };
  return runtime.location?.origin ?? "chrome-extension://<extension-id>";
}

function buildForbiddenOriginMessage(apiUrl: string): string {
  const origin = getRuntimeOrigin();
  return `Ollama HTTP 403. Likely blocked origin. Add ${origin} to OLLAMA_ORIGINS and restart Ollama. API ${apiUrl}`;
}

export class OllamaRequestError extends Error {
  readonly apiUrl: string;
  readonly model: string;
  readonly prompt: string;

  constructor(message: string, apiUrl: string, model: string, prompt: string) {
    super(message);
    this.name = "OllamaRequestError";
    this.apiUrl = apiUrl;
    this.model = model;
    this.prompt = prompt;
  }
}

function normalizeConfidence(value: unknown): AISelectorDecision["confidence"] {
  if (value === "very_high" || value === "high" || value === "medium" || value === "low") {
    return value;
  }
  return "medium";
}

function normalizeWarnings(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((entry) => typeof entry === "string").map((entry) => entry.trim()).filter(Boolean).slice(0, 5);
}

function clampSelectedIndex(index: unknown, candidateCount: number): number {
  if (candidateCount <= 1) {
    return 0;
  }

  const numeric = Number(index);
  if (!Number.isInteger(numeric)) {
    return 0;
  }

  return Math.min(Math.max(numeric, 0), candidateCount - 1);
}

function parseJsonObject(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Empty AI response");
  }

  const withoutFence = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    return JSON.parse(withoutFence) as unknown;
  } catch {
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");
    if (start < 0 || end <= start) {
      throw new Error("AI response is not valid JSON");
    }
    return JSON.parse(withoutFence.slice(start, end + 1)) as unknown;
  }
}

function toDecision(result: unknown, candidateCount: number): Omit<AISelectorDecision, "source"> {
  if (!result || typeof result !== "object") {
    throw new Error("AI response JSON must be an object");
  }

  const parsed = result as {
    selectedCandidateIndex?: unknown;
    confidence?: unknown;
    reason?: unknown;
    warnings?: unknown;
  };

  return {
    selectedCandidateIndex: clampSelectedIndex(parsed.selectedCandidateIndex, candidateCount),
    confidence: normalizeConfidence(parsed.confidence),
    reason: typeof parsed.reason === "string" && parsed.reason.trim().length > 0 ? parsed.reason.trim() : "Selected by local Ollama model.",
    warnings: normalizeWarnings(parsed.warnings)
  };
}

function confidenceFromScore(score: number): AISelectorDecision["confidence"] {
  if (score >= 90) {
    return "very_high";
  }
  if (score >= 75) {
    return "high";
  }
  if (score >= 55) {
    return "medium";
  }
  return "low";
}

export class MockAIClient implements AIClient {
  async rankSelector(request: SelectorRankingRequest): Promise<AISelectorDecision> {
    if (request.candidates.length === 0) {
      return {
        selectedCandidateIndex: 0,
        confidence: "low",
        reason: "No selector candidates available.",
        warnings: ["No candidates to rank"],
        source: "deterministic-fallback"
      };
    }

    let bestIndex = 0;
    let bestScore = -1;

    request.candidates.forEach((candidate, index) => {
      let score = candidate.stabilityScore;
      if (candidate.warning) {
        score -= 8;
      }
      if (candidate.selectorType === "xpath-absolute") {
        score -= 25;
      }
      if (candidate.selectorType === "css" && candidate.selector.includes(".")) {
        score -= 6;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });

    const selected = request.candidates[bestIndex];
    const warnings = selected.warning ? [selected.warning] : [];

    return {
      selectedCandidateIndex: bestIndex,
      confidence: confidenceFromScore(bestScore),
      reason: `Selected ${selected.selectorType} with score ${Math.max(0, Math.round(bestScore))}.`,
      warnings,
      source: "deterministic-fallback"
    };
  }
}

export class OllamaAIClient implements AIClient {
  private readonly endpoint: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly cooldownMs: number;
  private unavailableUntil = 0;
  private unavailableReason = "Ollama temporarily unavailable";

  constructor(options: OllamaAIClientOptions = {}) {
    this.endpoint = options.endpoint ?? DEFAULT_OLLAMA_ENDPOINT;
    this.model = options.model ?? DEFAULT_OLLAMA_MODEL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_OLLAMA_TIMEOUT_MS;
    this.cooldownMs = options.cooldownMs ?? DEFAULT_OLLAMA_COOLDOWN_MS;
  }

  async rankSelector(request: SelectorRankingRequest): Promise<AISelectorDecision> {
    if (request.candidates.length === 0) {
      return {
        selectedCandidateIndex: 0,
        confidence: "low",
        reason: "No selector candidates available.",
        warnings: ["No candidates to rank"],
        source: "deterministic-fallback"
      };
    }

    const prompt = buildRankingPrompt(request);
    const apiUrl = `${this.endpoint}/api/generate`;
    if (Date.now() < this.unavailableUntil) {
      throw new OllamaRequestError(this.unavailableReason, apiUrl, this.model, prompt);
    }

    const controller = new AbortController();
    const timeoutId = globalThis.setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: this.model,
          prompt,
          stream: false,
          format: "json",
          options: {
            temperature: 0
          }
        }),
        signal: controller.signal
      });

      if (!response.ok) {
        const responseText = (await response.text()).trim();
        const shortDetail = responseText ? ` Detail: ${responseText.slice(0, 180)}` : "";
        const baseMessage = response.status === 403
          ? buildForbiddenOriginMessage(apiUrl)
          : `Ollama HTTP ${response.status} at ${apiUrl}`;
        throw new OllamaRequestError(`${baseMessage}${shortDetail}`, apiUrl, this.model, prompt);
      }

      const body = (await response.json()) as OllamaGenerateResponse;
      if (!body.response || typeof body.response !== "string") {
        throw new OllamaRequestError("Ollama response missing text payload", apiUrl, this.model, prompt);
      }

      const parsed = parseJsonObject(body.response);
      this.unavailableUntil = 0;
      this.unavailableReason = "Ollama temporarily unavailable";
      return {
        ...toDecision(parsed, request.candidates.length),
        source: "ollama",
        debug: {
          apiUrl,
          model: this.model,
          prompt
        }
      };
    } catch (error) {
      if (error instanceof OllamaRequestError) {
        this.unavailableUntil = Date.now() + this.cooldownMs;
        this.unavailableReason = error.message;
        throw error;
      }

      const reason = error instanceof Error ? error.message : String(error);
      const wrapped = new OllamaRequestError(`Ollama request failed: ${reason}`, apiUrl, this.model, prompt);
      this.unavailableUntil = Date.now() + this.cooldownMs;
      this.unavailableReason = wrapped.message;
      throw wrapped;
    } finally {
      globalThis.clearTimeout(timeoutId);
    }
  }
}
