import {
  clearRecording,
  clearRecordedSteps,
  createDefaultRecordingState,
  getRecordedSteps,
  getRecordingState,
  RECORDING_KEY,
  saveRecordedStep,
  setIsRecording
} from "./storage";
import type { RecordedStep, RecordingState } from "./types";

export const RECORDING_RUNTIME_MESSAGES = {
  ping: "AUTOPILOT_PING",
  start: "AUTOPILOT_START_RECORDING",
  stop: "AUTOPILOT_STOP_RECORDING"
} as const;

export { RECORDING_KEY, createDefaultRecordingState, getRecordingState, clearRecording };
export { getRecordedSteps, clearRecordedSteps };

export async function setRecordingActive(isRecording: boolean): Promise<RecordingState> {
  return setIsRecording(isRecording);
}

export async function appendRecordedStep(step: RecordedStep): Promise<RecordingState> {
  return saveRecordedStep(step);
}

export function isInjectablePageUrl(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}

export function subscribeToRecordingState(onChange: (state: RecordingState) => void): () => void {
  const listener: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (changes, areaName) => {
    if (areaName !== "local" || !changes[RECORDING_KEY]) {
      return;
    }

    const nextState = changes[RECORDING_KEY].newValue as RecordingState | undefined;
    onChange(nextState ?? createDefaultRecordingState());
  };

  chrome.storage.onChanged.addListener(listener);
  return () => {
    chrome.storage.onChanged.removeListener(listener);
  };
}
