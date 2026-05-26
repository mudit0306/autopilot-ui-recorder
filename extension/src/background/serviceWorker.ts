import {
  clearRecordedSteps,
  getRecordingState,
  isInjectablePageUrl,
  RECORDING_RUNTIME_MESSAGES,
  setRecordingActive
} from "../shared/recordingState";

const isDev = import.meta.env.DEV;

function debugLog(message: string, details?: unknown): void {
  if (!isDev) {
    return;
  }
  console.info(`[AutoPilot Recorder] ${message}`, details ?? "");
}

function warnLog(message: string, details?: unknown): void {
  console.warn(`[AutoPilot Recorder] ${message}`, details ?? "");
}

async function getActiveInjectableTab(): Promise<chrome.tabs.Tab | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return undefined;
  }

  debugLog("active tab detected", { id: tab.id, url: tab.url });
  return isInjectablePageUrl(tab.url) ? tab : undefined;
}

async function getInjectableTabs(): Promise<chrome.tabs.Tab[]> {
  const tabs = await chrome.tabs.query({});
  return tabs.filter((tab) => typeof tab.id === "number" && isInjectablePageUrl(tab.url));
}

async function pingRecorder(tabId: number): Promise<boolean> {
  try {
    await chrome.tabs.sendMessage(tabId, { type: RECORDING_RUNTIME_MESSAGES.ping });
    return true;
  } catch {
    return false;
  }
}

async function ensureRecorderReady(tabId: number): Promise<boolean> {
  if (await pingRecorder(tabId)) {
    return true;
  }

  debugLog("content script injection attempted", { tabId });
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content/recorder.js"]
    });
    const ready = await pingRecorder(tabId);
    if (ready) {
      debugLog("content script injection succeeded", { tabId });
      return true;
    }
    warnLog("content script injected but ping failed", { tabId });
    return false;
  } catch {
    warnLog("content script injection failed", { tabId });
    return false;
  }
}

async function sendToTab(tabId: number, type: string): Promise<void> {
  try {
    await chrome.tabs.sendMessage(tabId, { type });
  } catch {
    // Ignore pages where content scripts cannot respond.
  }
}

async function startRecordingAcrossTabs(): Promise<number> {
  const activeTab = await getActiveInjectableTab();
  const tabs = activeTab ? [activeTab] : [];
  const results = await Promise.all(tabs.map(async (tab) => {
    const tabId = tab.id as number;
    const ready = await ensureRecorderReady(tabId);
    if (ready) {
      await sendToTab(tabId, RECORDING_RUNTIME_MESSAGES.start);
    }
    return ready;
  }));

  return results.filter(Boolean).length;
}

async function stopRecordingAcrossTabs(): Promise<void> {
  const tabs = await getInjectableTabs();
  await Promise.all(tabs.map((tab) => sendToTab(tab.id as number, RECORDING_RUNTIME_MESSAGES.stop)));
}

chrome.runtime.onInstalled.addListener(() => {
  debugLog("Extension installed");
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== "complete" || !isInjectablePageUrl(tab.url)) {
    return;
  }

  void getRecordingState().then(async (state) => {
    if (!state.isRecording) {
      return;
    }

    const ready = await ensureRecorderReady(tabId);
    if (ready) {
      await sendToTab(tabId, RECORDING_RUNTIME_MESSAGES.start);
    }
  });
});

chrome.runtime.onMessage.addListener((message: { type?: string }, _sender, sendResponse) => {
  if (message?.type === RECORDING_RUNTIME_MESSAGES.start) {
    void clearRecordedSteps()
      .then(() => setRecordingActive(true))
      .then(() => startRecordingAcrossTabs())
      .then((readyTabCount) => {
        debugLog("Recording state changed", { isRecording: true, readyTabCount });
        sendResponse({ ok: true, readyTabCount });
      });
    return true;
  }

  if (message?.type === RECORDING_RUNTIME_MESSAGES.stop) {
    void setRecordingActive(false)
      .then(() => stopRecordingAcrossTabs())
      .then(() => {
        debugLog("Recording state changed", { isRecording: false });
        sendResponse({ ok: true });
      });
    return true;
  }

  if (message?.type === RECORDING_RUNTIME_MESSAGES.ping) {
    sendResponse({ ok: true, from: "service-worker" });
    return false;
  }

  return false;
});
