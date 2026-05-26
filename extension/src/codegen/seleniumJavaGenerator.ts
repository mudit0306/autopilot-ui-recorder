import type { InspectedStep } from "../shared/types";

function escapeJava(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function toSeleniumFind(step: InspectedStep): string {
  const selector = step.selectedSelector;
  if (!selector) {
    return "driver.findElement(By.cssSelector(\"body\"))";
  }
  return `driver.findElement(${selector.frameworkHintSelenium})`;
}

function actionLine(step: InspectedStep): string[] {
  const find = toSeleniumFind(step);
  if (step.step.action === "click") {
    return [`      ${find}.click();`];
  }
  if (step.step.action === "input") {
    const value = step.step.valuePlaceholder ?? "<TEXT>";
    return [`      ${find}.clear();`, `      ${find}.sendKeys(\"${escapeJava(value)}\");`];
  }
  if (step.step.action === "select") {
    return [
      `      new Select(${find}).selectByValue(\"value\");`
    ];
  }
  return ["      // Unsupported action"];
}

export function generateSeleniumJava(inspectedSteps: InspectedStep[]): string {
  const firstUrl = inspectedSteps[0]?.step.url ?? "https://example.com";

  const lines: string[] = [
    "import org.openqa.selenium.By;",
    "import org.openqa.selenium.WebDriver;",
    "import org.openqa.selenium.WebElement;",
    "import org.openqa.selenium.chrome.ChromeDriver;",
    "import org.openqa.selenium.support.ui.Select;",
    "",
    "public class GeneratedSeleniumScript {",
    "  public static void main(String[] args) throws InterruptedException {",
    "    WebDriver driver = new ChromeDriver();",
    "    try {",
    "      driver.manage().window().maximize();",
    `      driver.get(\"${escapeJava(firstUrl)}\");`,
    "      Thread.sleep(800);"
  ];

  inspectedSteps.forEach((step) => {
    lines.push(...actionLine(step));
    lines.push("      Thread.sleep(300);");
  });

  lines.push("    } finally {");
  lines.push("      driver.quit();");
  lines.push("    }");
  lines.push("  }");
  lines.push("}");

  return lines.join("\n");
}
