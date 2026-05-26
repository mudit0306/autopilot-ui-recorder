import type { ElementMetadata } from "../shared/types";
import { sanitizeUrl } from "./sanitizer";

function getAccessibleText(element: HTMLElement): string | undefined {
  const aria = element.getAttribute("aria-label")?.trim();
  if (aria) {
    return aria;
  }
  const text = element.textContent?.replace(/\s+/g, " ").trim();
  if (text) {
    return text.slice(0, 100);
  }
  return undefined;
}

function findNearestHeadingText(element: HTMLElement): string | undefined {
  let current: HTMLElement | null = element;
  while (current) {
    const heading = current.querySelector("h1, h2, h3, h4, h5, h6") as HTMLElement | null;
    if (heading?.textContent?.trim()) {
      return heading.textContent.trim().slice(0, 100);
    }
    current = current.parentElement;
  }
  return undefined;
}

export function extractElementMetadata(element: HTMLElement, rawUrl: string): ElementMetadata {
  const form = element.closest("form");
  const nearestFormId = form?.getAttribute("id") ?? undefined;
  const nearestFormName = form?.getAttribute("name") ?? undefined;

  const location = new URL(sanitizeUrl(rawUrl));

  return {
    tagName: element.tagName.toLowerCase(),
    inputType: element.getAttribute("type")?.toLowerCase() ?? undefined,
    role: element.getAttribute("role") ?? undefined,
    ariaLabel: element.getAttribute("aria-label") ?? undefined,
    text: getAccessibleText(element),
    id: element.getAttribute("id") ?? undefined,
    name: element.getAttribute("name") ?? undefined,
    placeholder: element.getAttribute("placeholder") ?? undefined,
    dataTestId: element.getAttribute("data-testid") ?? undefined,
    dataTest: element.getAttribute("data-test") ?? undefined,
    dataCy: element.getAttribute("data-cy") ?? undefined,
    dataQa: element.getAttribute("data-qa") ?? undefined,
    classNames: Array.from(element.classList),
    nearestFormId,
    nearestFormName,
    nearestHeading: findNearestHeadingText(element),
    origin: location.origin,
    path: location.pathname
  };
}
