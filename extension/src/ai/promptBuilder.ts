import type { SelectorRankingRequest } from "../shared/types";

export function buildRankingPrompt(request: SelectorRankingRequest): string {
  const payload = {
    action: request.action,
    metadata: request.metadata,
    semanticContext: request.semanticContext,
    candidates: request.candidates.map((candidate, index) => ({
      index,
      selector: candidate.selector,
      selectorType: candidate.selectorType,
      score: candidate.stabilityScore,
      warning: candidate.warning
    }))
  };

  return [
    "You are a selector ranking assistant for browser test automation.",
    "Pick the most stable selector candidate for long-term maintainability.",
    "Prefer data-test style attributes and stable ids before brittle CSS or XPath.",
    "Avoid absolute XPath unless no better option exists.",
    "Return only JSON with this exact shape:",
    '{"selectedCandidateIndex": number, "confidence": "low|medium|high|very_high", "reason": string, "warnings": string[]}',
    `selectedCandidateIndex must be between 0 and ${Math.max(payload.candidates.length - 1, 0)}.`,
    "Input:",
    JSON.stringify(payload, null, 2)
  ].join("\n");
}
