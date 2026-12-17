import com.microsoft.playwright.*;

public class GeneratedPlaywrightScript {
  public static void main(String[] args) {
    try (Playwright playwright = Playwright.create()) {
      Browser browser = playwright.chromium().launch(new BrowserType.LaunchOptions().setHeadless(false));
      BrowserContext context = browser.newContext();
      Page page = context.newPage();
      page.navigate("https://example.com/login");
      page.locator("#username").click();
      page.locator("#username").fill("<TEXT>");
      page.locator("#username").selectOption("value");
    }
  }
}