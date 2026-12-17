# AutoPilot UI Recorder - Java Generator Verification

**Date:** 17 December 2026  
**Source:** user-provided `autopilot-ui-recorder-main.zip`  
**Scope:** `extension/src/codegen/playwrightJavaGenerator.ts`, `seleniumJavaGenerator.ts`, and adjacent types/recorder implementation.

## Test method

Compiled the two TypeScript generator modules using `tsc` and directly invoked both generator exports with synthetic `InspectedStep` objects. No browser extension was installed. No tests depend on corporate systems, web access, or Ollama. Generated Java files were saved as examples; they have **not** been compiled against Playwright Java or Selenium Java dependencies or run against a browser.

## Results

**13 checks: 9 passed, 4 failed.** Details in `test-results.json`.

### Verified functionality

- Playwright emits a click action using its selected locator.
- Selenium emits a click action using its selected locator.
- Playwright emits `fill()` with input placeholders.
- Selenium emits `clear()` and `sendKeys()` for input.
- Both generators escape backslashes and double quotation marks.
- Both emit the recorded first-step URL for ordinary URL input.
- Both generate non-empty Java starter classes for an empty step list (defaulting to example.com).
- Playwright emits a warning comment when an action has no selected locator.
- Playwright uses the selected locator provided in the inspected step.

### Defects / problematic behavior

1. **High: missing Selenium selector silently targets the page body.** In `seleniumJavaGenerator.ts`, `toSeleniumFind()` returns `driver.findElement(By.cssSelector("body"))` if no selector is selected. The generated test could click or type into an unintended element. Better: emit a TODO/comment or fail generation for that step; do not use an unrelated fallback.
2. **High: dropdown selection uses the hardcoded literal `"value"`.** Both generators generate `selectOption("value")` / `selectByValue("value")`. The recorder captures select actions with a placeholder `"<SELECT_OPTION>"`, not the actual chosen option. Given the deliberate placeholder approach, generate a clear TODO and editable placeholder instead of implying the literal value is correct.
3. **Medium: Java string escaping does not cover newline/control characters.** `escapeJava()` handles `\\` and `"`, but not `\n`, `\r`, `\t` and other control characters. Input text can result in malformed Java source.
4. **Medium: URL string escaping has the same issue.** Malformed or unexpected URL input containing newlines can appear directly inside Java string literals. Real browser URLs normally won't contain literal newlines; this is a robustness issue, not evidence of a common production failure.

### Other notes (not counted as failures)

- The Selenium generator inserts fixed `Thread.sleep(800)` and `Thread.sleep(300)` statements. Prefer explicit, condition-based waits in future improvements.
- The recorder stores placeholder values for sensitive text and dropdown selection; generated scripts are deliberately **starter code** requiring human adjustment. This is consistent with MVP positioning.
- The UI/browser workflow, selector generation against real DOM, Ollama connectivity, and end-to-end test execution were **not verified**.

## Suggested next work

1. Replace missing Selenium selector fallback with a conspicuous TODO or error.
2. Replace hardcoded dropdown value with an explicit user-editable placeholder and warning.
3. Introduce shared `escapeJavaString` helper for input, locators, and URLs; cover control characters.
4. Add regression tests to the repository and CI; only mark them passing after re-running on the updated source.
5. Where possible, compile generated Java against Playwright/Selenium Java dependencies and execute tests on a noncorporate environment permitted for extension use.

## Files in this package

- `test-results.json`: detailed output from the executed checks.
- `generated/GeneratedPlaywrightScript.java` and `generated/GeneratedSeleniumScript.java`: examples produced by the **current** generators. Do not interpret them as fully valid or runnable tests.
- `verify-generator.mjs`: one-off harness from the audit environment; paths within it are audit-specific and require adaptation before using in a repository.
