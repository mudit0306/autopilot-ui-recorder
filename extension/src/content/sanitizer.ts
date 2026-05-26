import type { ElementMetadata } from "../shared/types";

const SENSITIVE_NAME_PATTERN = /(token|secret|auth|session|csrf|jwt|otp|password)/i;
const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_PATTERN = /\+?[0-9][0-9\s\-()]{7,}/;
const TOKENISH_PATTERN = /[A-Za-z0-9_-]{20,}/;

export function sanitizeUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return rawUrl.split("?")[0] ?? rawUrl;
  }
}

function clip(value: string | undefined, max = 120): string | undefined {
  if (!value) {
    return undefined;
  }
  const cleaned = value.trim();
  if (!cleaned) {
    return undefined;
  }
  return cleaned.length > max ? `${cleaned.slice(0, max)}...` : cleaned;
}

function looksGenerated(value: string | undefined): boolean {
  if (!value) {
    return false;
  }
  return /\d{3,}/.test(value) || /[A-Fa-f0-9]{8,}/.test(value);
}

function maskSensitiveText(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  if (EMAIL_PATTERN.test(value)) {
    return "<EMAIL>";
  }
  if (PHONE_PATTERN.test(value)) {
    return "<PHONE>";
  }
  if (TOKENISH_PATTERN.test(value)) {
    return "<TOKEN>";
  }
  return clip(value);
}

export function placeholderForInput(inputType?: string): string {
  const normalized = (inputType ?? "text").toLowerCase();
  if (normalized === "password") {
    return "<PASSWORD>";
  }
  if (normalized === "email") {
    return "<EMAIL>";
  }
  if (normalized === "tel") {
    return "<PHONE>";
  }
  if (normalized === "number") {
    return "<NUMBER>";
  }
  if (normalized === "search") {
    return "<SEARCH_TEXT>";
  }
  return "<TEXT>";
}

export function sanitizeMetadata(metadata: ElementMetadata): ElementMetadata {
  const cleaned: ElementMetadata = {
    ...metadata,
    id: sanitizeIdentifier(metadata.id),
    name: sanitizeIdentifier(metadata.name),
    ariaLabel: maskSensitiveText(metadata.ariaLabel),
    text: maskSensitiveText(metadata.text),
    placeholder: maskSensitiveText(metadata.placeholder),
    nearestHeading: clip(metadata.nearestHeading, 80),
    nearestFormId: sanitizeIdentifier(metadata.nearestFormId),
    nearestFormName: sanitizeIdentifier(metadata.nearestFormName),
    classNames: metadata.classNames?.slice(0, 5).map((cls) => sanitizeIdentifier(cls) ?? "").filter(Boolean)
  };

  if (SENSITIVE_NAME_PATTERN.test(cleaned.name ?? "")) {
    cleaned.name = "<SENSITIVE_NAME>";
  }
  if (SENSITIVE_NAME_PATTERN.test(cleaned.id ?? "")) {
    cleaned.id = "<SENSITIVE_ID>";
  }

  return cleaned;
}

export function sanitizeIdentifier(value?: string): string | undefined {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  if (SENSITIVE_NAME_PATTERN.test(trimmed)) {
    return "<SENSITIVE>";
  }
  if (looksGenerated(trimmed)) {
    return "<GENERATED_ID>";
  }
  return clip(trimmed, 60);
}

export function shouldSkipElement(element: Element): boolean {
  const tag = element.tagName.toLowerCase();
  if (tag === "script" || tag === "style") {
    return true;
  }
  if (tag === "input") {
    const type = (element.getAttribute("type") ?? "").toLowerCase();
    if (type === "hidden") {
      return true;
    }
  }
  return false;
}
