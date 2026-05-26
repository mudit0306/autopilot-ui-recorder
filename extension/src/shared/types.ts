export type ActionType = "click" | "input" | "select";

export type SelectorType =
  | "data-testid"
  | "data-test"
  | "data-cy"
  | "data-qa"
  | "id"
  | "name"
  | "aria-label"
  | "role-text"
  | "placeholder"
  | "label"
  | "css"
  | "xpath-relative"
  | "xpath-absolute";

export interface SelectorCandidate {
  selector: string;
  selectorType: SelectorType;
  frameworkHintPlaywright: string;
  frameworkHintSelenium: string;
  stabilityScore: number;
  warning?: string;
}

export interface ElementMetadata {
  tagName: string;
  inputType?: string;
  role?: string;
  ariaLabel?: string;
  text?: string;
  id?: string;
  name?: string;
  placeholder?: string;
  dataTestId?: string;
  dataTest?: string;
  dataCy?: string;
  dataQa?: string;
  classNames?: string[];
  nearestFormId?: string;
  nearestFormName?: string;
  nearestHeading?: string;
  origin: string;
  path: string;
}

export interface RecordedStep {
  id: string;
  timestamp: number;
  action: ActionType;
  url: string;
  metadata: ElementMetadata;
  candidateSelectors: SelectorCandidate[];
  valuePlaceholder?: string;
}

export interface RecordingState {
  isRecording: boolean;
  steps: RecordedStep[];
  sessionStartedAt: number | null;
  updatedAt: number;
}

export interface AISelectorDecision {
  selectedCandidateIndex: number;
  confidence: "low" | "medium" | "high" | "very_high";
  reason: string;
  warnings: string[];
  source: "ollama" | "deterministic-fallback";
  debug?: {
    apiUrl?: string;
    model?: string;
    prompt?: string;
    error?: string;
  };
}

export interface SelectorRankingRequest {
  action: ActionType;
  metadata: ElementMetadata;
  candidates: SelectorCandidate[];
  semanticContext: {
    nearestHeading?: string;
    nearestFormName?: string;
  };
}

export interface InspectedStep {
  step: RecordedStep;
  decision: AISelectorDecision;
  selectedSelector?: SelectorCandidate;
  alternateSelectors: SelectorCandidate[];
}
