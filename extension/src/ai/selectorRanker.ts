import { MockAIClient, OllamaAIClient, OllamaRequestError, type AIClient } from "./aiClient";
import type { AISelectorDecision, InspectedStep, RecordedStep, SelectorRankingRequest } from "../shared/types";

export async function inspectSteps(
  steps: RecordedStep[],
  primaryClient: AIClient = new OllamaAIClient(),
  fallbackClient: AIClient = new MockAIClient()
): Promise<InspectedStep[]> {
  const inspected: InspectedStep[] = [];

  for (const step of steps) {
    const request: SelectorRankingRequest = {
      action: step.action,
      metadata: step.metadata,
      candidates: step.candidateSelectors,
      semanticContext: {
        nearestHeading: step.metadata.nearestHeading,
        nearestFormName: step.metadata.nearestFormName
      }
    };

    let decision: AISelectorDecision;
    try {
      decision = await primaryClient.rankSelector(request);
    } catch (error) {
      const fallbackDecision = await fallbackClient.rankSelector(request);
      const fallbackDebug = {
        ...fallbackDecision.debug,
        error: error instanceof Error ? error.message : String(error)
      };

      if (error instanceof OllamaRequestError) {
        fallbackDebug.apiUrl = error.apiUrl;
        fallbackDebug.model = error.model;
        fallbackDebug.prompt = error.prompt;
      }

      decision = {
        ...fallbackDecision,
        source: "deterministic-fallback",
        reason: `${fallbackDecision.reason} (fallback: local deterministic ranker)`,
        debug: fallbackDebug
      };
    }

    const selectedSelector = step.candidateSelectors[decision.selectedCandidateIndex];

    inspected.push({
      step,
      decision,
      selectedSelector,
      alternateSelectors: step.candidateSelectors.filter((_, idx) => idx !== decision.selectedCandidateIndex)
    });
  }

  return inspected;
}
