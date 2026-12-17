import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.support.ui.Select;

public class GeneratedSeleniumScript {
  public static void main(String[] args) throws InterruptedException {
    WebDriver driver = new ChromeDriver();
    try {
      driver.manage().window().maximize();
      driver.get("https://example.com/login");
      Thread.sleep(800);
      driver.findElement(By.cssSelector("#username")).click();
      Thread.sleep(300);
      driver.findElement(By.cssSelector("#username")).clear();
      driver.findElement(By.cssSelector("#username")).sendKeys("<TEXT>");
      Thread.sleep(300);
      new Select(driver.findElement(By.cssSelector("#username"))).selectByValue("value");
      Thread.sleep(300);
    } finally {
      driver.quit();
    }
  }
}