import type { RecordedStep, RecordingState } from "./types";

export const RECORDING_KEY = "autopilotRecording";

export function createDefaultRecordingState(): RecordingState {
  return {
    isRecording: false,
    steps: [],
    sessionStartedAt: null,
    updatedAt: Date.now()
  };
}

export async function getRecordingState(): Promise<RecordingState> {
  const data = await chrome.storage.local.get(RECORDING_KEY);
  return (data[RECORDING_KEY] as RecordingState | undefined) ?? createDefaultRecordingState();
}

export async function setRecordingState(state: RecordingState): Promise<void> {
  await chrome.storage.local.set({ [RECORDING_KEY]: state });
}

export async function getRecordedSteps(): Promise<RecordedStep[]> {
  const state = await getRecordingState();
  return state.steps;
}

export async function setIsRecording(isRecording: boolean): Promise<RecordingState> {
  const current = await getRecordingState();
  const next: RecordingState = {
    ...current,
    isRecording,
    sessionStartedAt: isRecording ? Date.now() : current.sessionStartedAt ?? null,
    updatedAt: Date.now()
  };
  await setRecordingState(next);
  return next;
}

export async function clearRecording(): Promise<RecordingState> {
  const next: RecordingState = createDefaultRecordingState();
  await setRecordingState(next);
  return next;
}

export async function clearRecordedSteps(): Promise<RecordingState> {
  const current = await getRecordingState();
  const next: RecordingState = {
    ...current,
    steps: [],
    updatedAt: Date.now()
  };
  await setRecordingState(next);
  return next;
}

export async function appendStep(step: RecordedStep): Promise<RecordingState> {
  const current = await getRecordingState();
  const next: RecordingState = {
    ...current,
    steps: [...current.steps, step],
    updatedAt: Date.now()
  };
  await setRecordingState(next);
  return next;
}

export async function saveRecordedStep(step: RecordedStep): Promise<RecordingState> {
  return appendStep(step);
}
