import type { ElementMetadata, SelectorCandidate, SelectorType } from "../shared/types";

function quote(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function cssEscapeSimple(value: string): string {
  return value.replace(/(["\\#.:\[\]>+~*\s])/g, "\\$1");
}

function isStable(value?: string): boolean {
  if (!value) {
    return false;
  }
  if (value.length < 2) {
    return false;
  }
  return !(/\d{3,}/.test(value) || /[A-Fa-f0-9]{8,}/.test(value));
}

function addCandidate(
  list: SelectorCandidate[],
  selector: string,
  selectorType: SelectorType,
  score: number,
  playwright: string,
  selenium: string,
  warning?: string
): void {
  if (!selector || list.some((item) => item.selector === selector && item.selectorType === selectorType)) {
    return;
  }

  list.push({
    selector,
    selectorType,
    frameworkHintPlaywright: playwright,
    frameworkHintSelenium: selenium,
    stabilityScore: Math.max(0, Math.min(100, score)),
    warning
  });
}

function buildRelativeXPath(element: HTMLElement): string {
  const tag = element.tagName.toLowerCase();
  const id = element.getAttribute("id");
  if (id && isStable(id)) {
    return `//*[@id="${quote(id)}"]`;
  }
  const name = element.getAttribute("name");
  if (name && isStable(name)) {
    return `//${tag}[@name="${quote(name)}"]`;
  }
  const text = element.textContent?.trim();
  if (text) {
    return `//${tag}[contains(normalize-space(), "${quote(text.slice(0, 30))}")]`;
  }
  return `//${tag}`;
}

function buildAbsoluteXPath(element: HTMLElement): string {
  const parts: string[] = [];
  let current: HTMLElement | null = element;
  while (current && current.nodeType === Node.ELEMENT_NODE) {
    const tag = current.tagName.toLowerCase();
    let index = 1;
    let sibling = current.previousElementSibling;
    while (sibling) {
      if (sibling.tagName.toLowerCase() === tag) {
        index += 1;
      }
      sibling = sibling.previousElementSibling;
    }
    parts.unshift(`${tag}[${index}]`);
    current = current.parentElement;
  }
  return `/${parts.join("/")}`;
}

export function generateSelectorCandidates(element: HTMLElement, metadata: ElementMetadata): SelectorCandidate[] {
  const candidates: SelectorCandidate[] = [];

  const dataAttrs: Array<[SelectorType, string | undefined, string]> = [
    ["data-testid", metadata.dataTestId, "data-testid"],
    ["data-test", metadata.dataTest, "data-test"],
    ["data-cy", metadata.dataCy, "data-cy"],
    ["data-qa", metadata.dataQa, "data-qa"]
  ];

  dataAttrs.forEach(([type, value, attr], i) => {
    if (!value) {
      return;
    }
    const selector = `[${attr}="${quote(value)}"]`;
    addCandidate(
      candidates,
      selector,
      type,
      98 - i,
      `page.locator("${quote(selector)}")`,
      `By.cssSelector("${quote(selector)}")`
    );
  });

  if (metadata.id) {
    const selector = `#${cssEscapeSimple(metadata.id)}`;
    addCandidate(
      candidates,
      selector,
      "id",
      isStable(metadata.id) ? 92 : 55,
      `page.locator("${quote(selector)}")`,
      `By.cssSelector("${quote(selector)}")`,
      isStable(metadata.id) ? undefined : "ID looks generated"
    );
  }

  if (metadata.name) {
    const selector = `[name="${quote(metadata.name)}"]`;
    addCandidate(
      candidates,
      selector,
      "name",
      isStable(metadata.name) ? 88 : 60,
      `page.locator("${quote(selector)}")`,
      `By.cssSelector("${quote(selector)}")`,
      isStable(metadata.name) ? undefined : "Name may be dynamic"
    );
  }

  if (metadata.ariaLabel) {
    const selector = `[aria-label="${quote(metadata.ariaLabel)}"]`;
    addCandidate(
      candidates,
      selector,
      "aria-label",
      82,
      `page.getByLabel("${quote(metadata.ariaLabel)}")`,
      `By.cssSelector("${quote(selector)}")`
    );
  }

  if (metadata.role && metadata.text) {
    const selector = `[role="${quote(metadata.role)}"]`;
    addCandidate(
      candidates,
      selector,
      "role-text",
      78,
      `page.locator("${quote(selector)}")`,
      `By.cssSelector("${quote(selector)}")`,
      "Role+text may be ambiguous on dense pages"
    );
  }

  if (metadata.placeholder) {
    const selector = `[placeholder="${quote(metadata.placeholder)}"]`;
    addCandidate(
      candidates,
      selector,
      "placeholder",
      72,
      `page.getByPlaceholder("${quote(metadata.placeholder)}")`,
      `By.cssSelector("${quote(selector)}")`
    );
  }

  if (metadata.tagName === "input" && metadata.id) {
    const labelSelector = `label[for="${quote(metadata.id)}"] + input`;
    addCandidate(
      candidates,
      labelSelector,
      "label",
      65,
      `page.locator("${quote(labelSelector)}")`,
      `By.cssSelector("${quote(labelSelector)}")`,
      "Label association fallback"
    );
  }

  const cssFallback = `${metadata.tagName}${metadata.classNames?.length ? `.${metadata.classNames.slice(0, 2).map(cssEscapeSimple).join(".")}` : ""}`;
  addCandidate(
    candidates,
    cssFallback,
    "css",
    50,
    `page.locator("${quote(cssFallback)}")`,
    `By.cssSelector("${quote(cssFallback)}")`,
    "Class-based selector can be brittle"
  );

  const relativeXPath = buildRelativeXPath(element);
  addCandidate(
    candidates,
    relativeXPath,
    "xpath-relative",
    45,
    `page.locator("xpath=${quote(relativeXPath)}")`,
    `By.xpath("${quote(relativeXPath)}")`,
    "XPath fallback"
  );

  const absoluteXPath = buildAbsoluteXPath(element);
  addCandidate(
    candidates,
    absoluteXPath,
    "xpath-absolute",
    20,
    `page.locator("xpath=${quote(absoluteXPath)}")`,
    `By.xpath("${quote(absoluteXPath)}")`,
    "Absolute XPath is last resort"
  );

  return candidates;
}
