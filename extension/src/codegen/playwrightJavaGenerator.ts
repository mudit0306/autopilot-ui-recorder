import type { InspectedStep } from "../shared/types";

function escapeJava(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function actionLine(step: InspectedStep): string[] {
  const selector = step.selectedSelector;
  if (!selector) {
    return ["      // Missing selector for this step"];
  }

  const locator = selector.frameworkHintPlaywright;

  if (step.step.action === "click") {
    return [`      ${locator}.click();`];
  }

  if (step.step.action === "input") {
    const value = step.step.valuePlaceholder ?? "<TEXT>";
    return [`      ${locator}.fill(\"${escapeJava(value)}\");`];
  }

  if (step.step.action === "select") {
    return [`      ${locator}.selectOption(\"value\");`];
  }

  return ["      // Unsupported action"];
}

export function generatePlaywrightJava(inspectedSteps: InspectedStep[]): string {
  const firstUrl = inspectedSteps[0]?.step.url ?? "https://example.com";
  const lines: string[] = [
    "import com.microsoft.playwright.*;",
    "",
    "public class GeneratedPlaywrightScript {",
    "  public static void main(String[] args) {",
    "    try (Playwright playwright = Playwright.create()) {",
    "      Browser browser = playwright.chromium().launch(new BrowserType.LaunchOptions().setHeadless(false));",
    "      BrowserContext context = browser.newContext();",
    "      Page page = context.newPage();",
    `      page.navigate(\"${escapeJava(firstUrl)}\");`
  ];

  inspectedSteps.forEach((step) => {
    lines.push(...actionLine(step));
  });

  lines.push("    }");
  lines.push("  }");
  lines.push("}");

  return lines.join("\n");
}
