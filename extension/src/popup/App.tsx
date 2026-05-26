import { useEffect, useState } from "react";
import { inspectSteps } from "../ai/selectorRanker";
import { generatePlaywrightJava } from "../codegen/playwrightJavaGenerator";
import { generateSeleniumJava } from "../codegen/seleniumJavaGenerator";
import {
  clearRecording,
  createDefaultRecordingState,
  getRecordingState,
  RECORDING_RUNTIME_MESSAGES,
  subscribeToRecordingState
} from "../shared/recordingState";
import type { InspectedStep, RecordedStep, RecordingState } from "../shared/types";

const isDev = import.meta.env.DEV;

function debugLog(message: string, details?: unknown): void {
  if (!isDev) {
    return;
  }
  console.info(`[AutoPilot Recorder] ${message}`, details ?? "");
}

async function sendRecordingCommand(type: string): Promise<{ ok?: boolean; readyTabCount?: number }> {
  return chrome.runtime.sendMessage({ type }) as Promise<{ ok?: boolean; readyTabCount?: number }>;
}

function formatSessionStartedAt(timestamp: number | null | undefined): string {
  if (!timestamp) {
    return "Not started yet";
  }

  return new Date(timestamp).toLocaleString([], {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function readableAction(action: RecordedStep["action"]): string {
  if (action === "click") {
    return "Click";
  }
  if (action === "input") {
    return "Type";
  }
  return "Select";
}

function getTargetSummary(step: RecordedStep): string {
  const { metadata } = step;
  const elementKind = metadata.role ?? metadata.tagName;
  const nameHint = metadata.ariaLabel ?? metadata.text ?? metadata.placeholder ?? metadata.name ?? metadata.id;

  if (nameHint) {
    return `${elementKind} "${nameHint}"`;
  }

  if (metadata.inputType) {
    return `${elementKind} (${metadata.inputType})`;
  }

  return elementKind;
}

function getStepContext(step: RecordedStep): string {
  const parts: string[] = [];
  const formName = step.metadata.nearestFormName ?? step.metadata.nearestFormId;
  if (formName) {
    parts.push(`form "${formName}"`);
  }

  if (step.metadata.nearestHeading) {
    parts.push(`section "${step.metadata.nearestHeading}"`);
  }

  if (parts.length === 0) {
    return `Page ${step.url}`;
  }

  return `${parts.join(" | ")} | Page ${step.url}`;
}

function describeStep(step: RecordedStep): string {
  const target = getTargetSummary(step);
  if (step.action === "input") {
    return `${readableAction(step.action)} ${step.valuePlaceholder ?? "<TEXT>"} into ${target}`;
  }

  if (step.action === "select") {
    return `${readableAction(step.action)} an option from ${target}`;
  }

  return `${readableAction(step.action)} ${target}`;
}

export function App() {
  const [state, setState] = useState<RecordingState>(createDefaultRecordingState());
  const [inspected, setInspected] = useState<InspectedStep[]>([]);
  const [generatedCode, setGeneratedCode] = useState<string>("");
  const [status, setStatus] = useState<string>("Open a normal website and click Start Recording.");
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const hasSteps = state.steps.length > 0;

  async function refreshState(): Promise<RecordingState> {
    const latest = await getRecordingState();
    setState(latest);
    return latest;
  }

  useEffect(() => {
    void refreshState();

    const unsubscribe = subscribeToRecordingState((nextState) => {
      setState(nextState);
      debugLog("Recording state changed", nextState);
    });

    const refreshOnVisibility = () => {
      void refreshState();
    };

    window.addEventListener("focus", refreshOnVisibility);
    document.addEventListener("visibilitychange", refreshOnVisibility);

    return () => {
      unsubscribe();
      window.removeEventListener("focus", refreshOnVisibility);
      document.removeEventListener("visibilitychange", refreshOnVisibility);
    };
  }, []);

  useEffect(() => {
    if (!state.isRecording) {
      return;
    }

    const intervalId = window.setInterval(() => {
      void refreshState();
    }, 800);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [state.isRecording]);

  async function startRecording(): Promise<void> {
    setIsBusy(true);
    setInspected([]);
    setGeneratedCode("");
    debugLog("Start recording clicked");

    try {
      const response = await sendRecordingCommand(RECORDING_RUNTIME_MESSAGES.start);
      const nextState = await refreshState();
      const readyTabCount = response.readyTabCount ?? 0;

      if (readyTabCount === 0) {
        setStatus("Recording is active. Open or refresh any normal http/https page to see the badge.");
      } else {
        setStatus(`Recording is active. Recorder ready on ${readyTabCount} tab(s).`);
      }

      debugLog("Recording state changed", nextState);
    } catch (error) {
      setStatus("Could not start recording on this page. Try a normal http/https website.");
      debugLog("Failed to start recording", error);
      await refreshState();
    } finally {
      setIsBusy(false);
    }
  }

  async function stopRecording(): Promise<void> {
    setIsBusy(true);
    debugLog("Stop recording clicked");

    try {
      await sendRecordingCommand(RECORDING_RUNTIME_MESSAGES.stop);
      const nextState = await refreshState();
      setStatus(nextState.steps.length > 0 ? `Recording stopped. ${nextState.steps.length} step(s) saved.` : "Recording stopped.");
      debugLog("Recording state changed", nextState);
    } catch (error) {
      setStatus("Could not stop recording cleanly. State was refreshed from storage.");
      debugLog("Failed to stop recording", error);
      await refreshState();
    } finally {
      setIsBusy(false);
    }
  }

  async function clearAll(): Promise<void> {
    setIsBusy(true);
    try {
      const nextState = await clearRecording();
      setState(nextState);
      setInspected([]);
      setGeneratedCode("");
      setStatus("Recording cleared.");
    } finally {
      setIsBusy(false);
    }
  }

  async function inspectRecording(): Promise<void> {
    setIsBusy(true);
    try {
      const currentState = await refreshState();
      if (currentState.steps.length === 0) {
        setInspected([]);
        setStatus("No steps found for inspect. Record a fresh interaction first.");
        return;
      }

      setStatus(`Inspecting ${currentState.steps.length} step(s)...`);
      const results = await inspectSteps(currentState.steps);
      setInspected(results);
      setStatus(`Inspect complete for ${results.length} step(s).`);
    } catch (error) {
      debugLog("Inspect failed", error);
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`Inspect failed: ${message}`);
    } finally {
      setIsBusy(false);
    }
  }

  async function generatePlaywright(): Promise<void> {
    setIsBusy(true);
    try {
      const currentState = await refreshState();
      const source = inspected.length > 0 ? inspected : await inspectSteps(currentState.steps);
      setInspected(source);
      setGeneratedCode(generatePlaywrightJava(source));
      setStatus("Generated Playwright Java.");
    } catch (error) {
      debugLog("Generate Playwright failed", error);
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`Generate Playwright failed: ${message}`);
    } finally {
      setIsBusy(false);
    }
  }

  async function generateSelenium(): Promise<void> {
    setIsBusy(true);
    try {
      const currentState = await refreshState();
      const source = inspected.length > 0 ? inspected : await inspectSteps(currentState.steps);
      setInspected(source);
      setGeneratedCode(generateSeleniumJava(source));
      setStatus("Generated Selenium Java.");
    } catch (error) {
      debugLog("Generate Selenium failed", error);
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`Generate Selenium failed: ${message}`);
    } finally {
      setIsBusy(false);
    }
  }

  async function copyCode(): Promise<void> {
    if (!generatedCode) {
      setStatus("No generated code to copy.");
      return;
    }

    await navigator.clipboard.writeText(generatedCode);
    setStatus("Generated code copied.");
  }

  return (
    <div className="app-shell">
      <header className="hero-card">
        <div>
          <p className="eyebrow">Browser Recorder</p>
          <h1>AutoPilot Recorder</h1>
          <p className="hero-copy">Record UI actions, inspect selectors, and generate Java automation snippets.</p>
        </div>
        <div className={`recording-pill ${state.isRecording ? "on" : "off"}`}>
          <span className="recording-dot" />
          <span>{state.isRecording ? "Recording" : "Stopped"}</span>
        </div>
      </header>

      <section className="panel status-panel">
        <div className="session-header">
          <div>
            <span className="session-label">Session</span>
            <strong className="session-time">{formatSessionStartedAt(state.sessionStartedAt)}</strong>
          </div>
          <div className={`session-badge ${state.isRecording ? "on" : "off"}`}>
            <span>{state.isRecording ? "Recording" : "Stopped"}</span>
            <strong>{state.steps.length} step(s)</strong>
          </div>
        </div>
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">State</span>
            <strong>{state.isRecording ? "Active" : "Idle"}</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">Steps</span>
            <strong>{state.steps.length}</strong>
          </div>
        </div>
        <p className="status-text">{status}</p>
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Controls</h2>
        </div>
        <div className="controls-grid">
          <button className="btn btn-primary" onClick={() => void startRecording()} disabled={state.isRecording || isBusy}>
            Start Recording
          </button>
          <button className="btn btn-danger" onClick={() => void stopRecording()} disabled={!state.isRecording || isBusy}>
            Stop Recording
          </button>
          <button className="btn" onClick={() => void clearAll()} disabled={!hasSteps || state.isRecording || isBusy}>
            Clear Recording
          </button>
          <button className="btn" onClick={() => void inspectRecording()} disabled={!hasSteps || isBusy}>
            Inspect Recording
          </button>
          <button className="btn" onClick={() => void generatePlaywright()} disabled={!hasSteps || isBusy}>
            Generate Playwright Java
          </button>
          <button className="btn" onClick={() => void generateSelenium()} disabled={!hasSteps || isBusy}>
            Generate Selenium Java
          </button>
          <button className="btn btn-wide" onClick={() => void copyCode()} disabled={!generatedCode || isBusy}>
            Copy Generated Code
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Recorded Steps</h2>
          <span className="section-meta">{state.steps.length} total</span>
        </div>
        {state.steps.length === 0 ? <p className="empty-state">No recorded steps yet.</p> : null}
        <ul className="step-list">
          {state.steps.map((step, index) => (
            <li key={step.id} className="step-card">
              <div className="step-title-row">
                <strong>Step {index + 1}</strong>
                <span className="action-chip">{step.action}</span>
              </div>
              <div className="step-description">{describeStep(step)}</div>
              <div className="step-url">{getStepContext(step)}</div>
              <div className="step-selector">Primary selector: {step.candidateSelectors[0]?.selector ?? "No selector available"}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Inspect</h2>
        </div>
        {inspected.length === 0 ? <p className="empty-state">Run Inspect Recording to rank selectors.</p> : null}
        <ul className="inspect-list">
          {inspected.map((item, index) => (
            <li key={item.step.id} className="inspect-card">
              <div className="step-title-row">
                <strong>Step {index + 1}</strong>
                <span className="confidence-chip">{item.decision.confidence}</span>
              </div>
              <div className="inspect-line"><span>Step</span><strong>{describeStep(item.step)}</strong></div>
              <div className="inspect-line"><span>Context</span><strong>{getStepContext(item.step)}</strong></div>
              <div className="inspect-line"><span>Best selector</span><strong>{item.selectedSelector?.selector ?? "n/a"}</strong></div>
              <div className="inspect-line"><span>AI source</span><strong>{item.decision.source}</strong></div>
              {item.decision.debug?.apiUrl ? <div className="inspect-line"><span>API</span><strong>{item.decision.debug.apiUrl}</strong></div> : null}
              {item.decision.debug?.model ? <div className="inspect-line"><span>Model</span><strong>{item.decision.debug.model}</strong></div> : null}
              <div className="inspect-line"><span>Reason</span><strong>{item.decision.reason}</strong></div>
              <div className="inspect-line"><span>Warnings</span><strong>{item.decision.warnings.join("; ") || "none"}</strong></div>
              {item.decision.debug?.error ? <div className="inspect-line"><span>AI error</span><strong>{item.decision.debug.error}</strong></div> : null}
              {item.decision.debug?.prompt ? (
                <details className="prompt-details">
                  <summary>Show prompt sent</summary>
                  <pre className="prompt-pre">{item.decision.debug.prompt}</pre>
                </details>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <div className="section-head">
          <h2>Generated Code</h2>
        </div>
        <textarea value={generatedCode} readOnly rows={14} placeholder="Generated Java code appears here..." />
      </section>
    </div>
  );
}
