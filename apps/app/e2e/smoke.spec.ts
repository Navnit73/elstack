import { test, expect } from "@playwright/test";

test("sign up, onboard, build and send a quote, customer accepts", async ({ page, browser }) => {
  const email = `e2e-${Date.now()}@example.com`;
  await page.goto("/signup");
  await page.fill("#name", "E2E Electrician");
  await page.fill("#email", email);
  await page.fill("#password", "contractor123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/onboarding/);
  await page.fill("#biz", "E2E Electric");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.fill("#tax", "7");
  await page.getByRole("button", { name: "Create my first quote" }).click();

  await expect(page).toHaveURL(/\/quotes\/new/);
  await page.getByRole("button", { name: /Service upgrade/ }).click();
  await expect(page).toHaveURL(/\/quotes\/[a-f0-9]{24}$/);

  await page.getByRole("button", { name: /Add customer/ }).click();
  await page.getByRole("button", { name: "New customer" }).click();
  await page.fill("#c-name", "Pat Customer");
  await page.fill("#c-email", "pat@example.com");
  await page.getByRole("button", { name: "Save and use" }).click();
  await expect(page.getByText("Pat Customer")).toBeVisible();
  await expect(page.locator("header [role=status]")).toHaveText(/Saved/, { timeout: 10_000 });

  await page.locator("button:visible", { hasText: "Send" }).last().click();
  await expect(page.locator("#send-to")).toHaveValue("pat@example.com");
  const publicUrl = await page.locator("#public-link").inputValue();
  await page.getByRole("button", { name: "Send by email" }).click();
  await expect(page.getByText(/Sent/).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("header").getByText("sent", { exact: true })).toBeVisible();

  expect(publicUrl).toMatch(/\/q\/[A-Za-z0-9_-]{24}$/);

  const customer = await (await browser.newContext()).newPage();
  await customer.goto(publicUrl);
  await expect(customer.getByRole("heading", { name: "Service upgrade" })).toBeVisible();
  await customer.getByRole("button", { name: "Accept quote" }).click();
  await customer.fill("#sig", "Pat Customer");
  // draw a signature stroke on the pad
  const pad = (await customer.getByRole("img", { name: "Draw your signature" }).boundingBox())!;
  await customer.mouse.move(pad.x + 30, pad.y + pad.height / 2);
  await customer.mouse.down();
  await customer.mouse.move(pad.x + 120, pad.y + pad.height / 3, { steps: 8 });
  await customer.mouse.move(pad.x + 220, pad.y + pad.height / 2, { steps: 8 });
  await customer.mouse.up();
  await customer.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(customer.getByText("Quote accepted")).toBeVisible();

  await page.reload();
  await expect(page.locator("header").getByText("accepted", { exact: true })).toBeVisible();
});
