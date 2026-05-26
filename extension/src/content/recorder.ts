import {
  appendRecordedStep,
  getRecordingState,
  RECORDING_RUNTIME_MESSAGES,
  subscribeToRecordingState
} from "../shared/recordingState";
import type { ActionType, RecordedStep, RecordingState } from "../shared/types";
import { extractElementMetadata } from "./domExtractor";
import { generateSelectorCandidates } from "./selectorGenerator";
import { placeholderForInput, sanitizeMetadata, sanitizeUrl, shouldSkipElement } from "./sanitizer";

declare global {
  interface Window {
    __AUTOPILOT_RECORDER_INITIALIZED__?: boolean;
  }
}

const isDev = import.meta.env.DEV;
const OVERLAY_ID = "autopilot-recorder-overlay";
const OVERLAY_STYLE_ID = "autopilot-recorder-overlay-style";
const OVERLAY_STOP_BUTTON_CLASS = "ap-recorder-stop";
const INPUT_DEBOUNCE_MS = 500;

let isRecording = false;
const pendingInputTimers = new Map<HTMLElement, number>();

function debugLog(message: string, details?: unknown): void {
  if (!isDev) {
    return;
  }
  console.info(`[AutoPilot Recorder] ${message}`, details ?? "");
}

function warnLog(message: string, details?: unknown): void {
  console.warn(`[AutoPilot Recorder] ${message}`, details ?? "");
}

function ensureOverlayStyles(): void {
  if (document.getElementById(OVERLAY_STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = OVERLAY_STYLE_ID;
  style.textContent = `
    #${OVERLAY_ID} {
      position: fixed;
      right: 18px;
      bottom: 18px;
      z-index: 2147483647;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: 999px;
      background: rgba(20, 24, 38, 0.92);
      color: #ffffff;
      box-shadow: 0 12px 30px rgba(8, 15, 32, 0.22);
      font: 600 12px/1.2 "Segoe UI", Tahoma, sans-serif;
      letter-spacing: 0.02em;
      pointer-events: auto;
      user-select: none;
      backdrop-filter: blur(8px);
    }

    #${OVERLAY_ID} .ap-recorder-dot {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      background: #ff4d6d;
      box-shadow: 0 0 0 0 rgba(255, 77, 109, 0.55);
      animation: ap-recorder-pulse 1.4s infinite;
      flex: 0 0 auto;
    }

    #${OVERLAY_ID} .${OVERLAY_STOP_BUTTON_CLASS} {
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      color: #ffffff;
      font: inherit;
      font-size: 11px;
      font-weight: 700;
      padding: 4px 10px;
      cursor: pointer;
      transition: background-color 120ms ease, border-color 120ms ease;
    }

    #${OVERLAY_ID} .${OVERLAY_STOP_BUTTON_CLASS}:hover {
      background: rgba(255, 255, 255, 0.2);
      border-color: rgba(255, 255, 255, 0.32);
    }

    #${OVERLAY_ID} .${OVERLAY_STOP_BUTTON_CLASS}:disabled {
      cursor: not-allowed;
      opacity: 0.55;
    }

    @keyframes ap-recorder-pulse {
      0% { box-shadow: 0 0 0 0 rgba(255, 77, 109, 0.55); }
      75% { box-shadow: 0 0 0 9px rgba(255, 77, 109, 0); }
      100% { box-shadow: 0 0 0 0 rgba(255, 77, 109, 0); }
    }
  `;
  document.documentElement.appendChild(style);
}

async function requestStopRecording(button: HTMLButtonElement): Promise<void> {
  button.disabled = true;
  button.textContent = "Stopping...";
  try {
    await chrome.runtime.sendMessage({ type: RECORDING_RUNTIME_MESSAGES.stop });
  } catch (error) {
    warnLog("Failed to stop recording from overlay", error);
    button.disabled = false;
    button.textContent = "Stop";
  }
}

function upsertOverlay(): void {
  ensureOverlayStyles();

  let overlay = document.getElementById(OVERLAY_ID);
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;

    const dot = document.createElement("span");
    dot.className = "ap-recorder-dot";

    const label = document.createElement("span");
    label.textContent = "Recording";

    const stopButton = document.createElement("button");
    stopButton.type = "button";
    stopButton.className = OVERLAY_STOP_BUTTON_CLASS;
    stopButton.textContent = "Stop";
    stopButton.addEventListener(
      "click",
      (event) => {
        event.preventDefault();
        event.stopPropagation();
        void requestStopRecording(stopButton);
      },
      true
    );

    overlay.append(dot, label, stopButton);
    document.documentElement.appendChild(overlay);
    debugLog("Badge injected");
  }
}

function removeOverlay(): void {
  const overlay = document.getElementById(OVERLAY_ID);
  if (!overlay) {
    return;
  }

  overlay.remove();
  debugLog("Badge removed");
}

async function syncFromStorage(): Promise<RecordingState> {
  const state = await getRecordingState();
  isRecording = state.isRecording;

  if (state.isRecording) {
    upsertOverlay();
  } else {
    removeOverlay();
  }

  debugLog("Recording state changed", state);
  return state;
}

function toHTMLElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof HTMLElement)) {
    return null;
  }
  return target;
}

function isOverlayElement(element: HTMLElement): boolean {
  return Boolean(element.closest(`#${OVERLAY_ID}`));
}

async function recordAction(action: ActionType, element: HTMLElement, valuePlaceholder?: string): Promise<void> {
  if (!isRecording || shouldSkipElement(element) || isOverlayElement(element)) {
    return;
  }

  const rawMetadata = extractElementMetadata(element, window.location.href);
  const metadata = sanitizeMetadata(rawMetadata);
  const candidateSelectors = generateSelectorCandidates(element, metadata);

  const step: RecordedStep = {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    action,
    url: sanitizeUrl(window.location.href),
    metadata,
    candidateSelectors,
    valuePlaceholder
  };

  const nextState = await appendRecordedStep(step);
  debugLog("Step recorded", { action: step.action, url: step.url, stepCount: nextState.steps.length });
}

function clearPendingInputTimer(element: HTMLElement): void {
  const timerId = pendingInputTimers.get(element);
  if (timerId === undefined) {
    return;
  }

  window.clearTimeout(timerId);
  pendingInputTimers.delete(element);
}

function queueInputRecord(element: HTMLElement): void {
  clearPendingInputTimer(element);
  const inputType = element.getAttribute("type")?.toLowerCase();
  const timerId = window.setTimeout(() => {
    pendingInputTimers.delete(element);
    void recordAction("input", element, placeholderForInput(inputType));
  }, INPUT_DEBOUNCE_MS);
  pendingInputTimers.set(element, timerId);
}

function flushPendingInput(element: HTMLElement): void {
  clearPendingInputTimer(element);
  const inputType = element.getAttribute("type")?.toLowerCase();
  void recordAction("input", element, placeholderForInput(inputType));
}

function flushAllPendingInputs(): void {
  const elements = Array.from(pendingInputTimers.keys());
  elements.forEach((element) => {
    flushPendingInput(element);
  });
}

function onClick(event: MouseEvent): void {
  const element = toHTMLElement(event.target);
  if (!element) {
    return;
  }
  void recordAction("click", element);
}

function onInput(event: Event): void {
  const element = toHTMLElement(event.target);
  if (!element) {
    return;
  }

  const tagName = element.tagName.toLowerCase();
  if (tagName !== "input" && tagName !== "textarea") {
    return;
  }

  queueInputRecord(element);
}

function onChange(event: Event): void {
  const element = toHTMLElement(event.target);
  if (!element) {
    return;
  }

  const tagName = element.tagName.toLowerCase();
  if (tagName === "select") {
    void recordAction("select", element, "<SELECT_OPTION>");
    return;
  }

  if (tagName === "input" || tagName === "textarea") {
    flushPendingInput(element);
  }
}

function attachDomListeners(): void {
  document.addEventListener("click", onClick, true);
  document.addEventListener("input", onInput, true);
  document.addEventListener("change", onChange, true);
  debugLog("event listeners attached");
}

function attachRuntimeListeners(): void {
  subscribeToRecordingState((nextState) => {
    if (!nextState.isRecording && isRecording) {
      flushAllPendingInputs();
    }

    isRecording = nextState.isRecording;
    if (nextState.isRecording) {
      upsertOverlay();
    } else {
      removeOverlay();
    }

    debugLog("Recording state changed", nextState);
  });

  chrome.runtime.onMessage.addListener((message: { type?: string }, _sender, sendResponse) => {
    if (message.type === RECORDING_RUNTIME_MESSAGES.ping) {
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === RECORDING_RUNTIME_MESSAGES.start) {
      void syncFromStorage()
        .then(() => {
          sendResponse({ ok: true });
        });
      return true;
    }

    if (message.type === RECORDING_RUNTIME_MESSAGES.stop) {
      flushAllPendingInputs();
      void syncFromStorage()
        .then(() => {
          sendResponse({ ok: true });
        });
      return true;
    }

    return false;
  });
}

function bootstrap(): void {
  if (window.__AUTOPILOT_RECORDER_INITIALIZED__) {
    debugLog("content script initialized from existing instance");
    void syncFromStorage();
    return;
  }

  window.__AUTOPILOT_RECORDER_INITIALIZED__ = true;
  debugLog("content script initialized");
  attachDomListeners();
  attachRuntimeListeners();
  void syncFromStorage();
}

bootstrap();
