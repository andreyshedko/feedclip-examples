import { expect, Page, test } from "@playwright/test";
import { webcrypto } from "node:crypto";
import path from "node:path";

const mockScript = path.join(__dirname, "media-mocks.js");
const createPaidLicense = async () => {
  const keyPair = await webcrypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"]
  );
  const encode = (value: string | ArrayBuffer) =>
    Buffer.from(value instanceof ArrayBuffer ? new Uint8Array(value) : value).toString("base64url");
  const now = Math.floor(Date.now() / 1_000);
  const header = encode(JSON.stringify({ alg: "ES256", typ: "FCL", kid: "examples-e2e" }));
  const claims = encode(
    JSON.stringify({
      iss: "https://license.feedclip.test",
      aud: "@feedclip/sdk",
      sub: "examples-e2e",
      projectId: "examples-e2e",
      plan: "paid",
      iat: now - 60,
      exp: now + 3_600,
    })
  );
  const input = `${header}.${claims}`;
  const signature = await webcrypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    keyPair.privateKey,
    new TextEncoder().encode(input)
  );
  return {
    token: `${input}.${encode(signature)}`,
    publicKey: await webcrypto.subtle.exportKey("jwk", keyPair.publicKey),
    issuer: "https://license.feedclip.test",
    audience: "@feedclip/sdk",
    projectId: "examples-e2e",
  };
};
const paidLicensePromise = createPaidLicense();

const openExample = async (page: Page, url: string): Promise<void> => {
  await page.addInitScript({ path: mockScript });
  await page.goto(url);
};

const completeRecording = async (page: Page): Promise<void> => {
  await expect(page.getByLabel("Example SaaS product")).toBeVisible();
  await expect(page.getByRole("button", { name: "Record screen" })).toHaveCount(0);
  const launcher = page.getByRole("button", { name: "Report a problem" });
  await expect(launcher).toBeVisible();
  await launcher.click();
  await expect(page.getByRole("dialog", { name: "Report a problem" })).toBeVisible();
  await page.getByRole("button", { name: "Record screen" }).click();
  await expect(page.getByRole("button", { name: "Stop recording" })).toBeVisible();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.getByText("Review and send")).toBeVisible();
};

for (const example of [
  { url: "http://127.0.0.1:4301", title: "FeedClip Free SDK demo — React" },
  { url: "http://127.0.0.1:4302", title: "FeedClip Free SDK demo — Vue" },
  { url: "http://127.0.0.1:4303", title: "FeedClip Free SDK demo — Angular" },
  { url: "http://127.0.0.1:4304", title: "FeedClip Pro SDK demo — React" },
  { url: "http://127.0.0.1:4305", title: "FeedClip Cloud demo — React" },
]) {
  test(`${example.title} publishes distinct, non-indexable demo metadata`, async ({ page }) => {
    await page.goto(example.url);
    await expect(page).toHaveTitle(example.title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /FeedClip/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow, noarchive'
    );
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      example.title
    );
  });
}

for (const example of [
  { name: "React", url: "http://127.0.0.1:4301", codeHeading: "React · Free SDK" },
  { name: "Vue", url: "http://127.0.0.1:4302", codeHeading: "Vue 3 · Free SDK" },
  { name: "Angular", url: "http://127.0.0.1:4303", codeHeading: "Angular · Free SDK" },
]) {
  test(`${example.name} Free example completes recording, upload, dedupe, and reset`, async ({ page }) => {
    await openExample(page, example.url);
    await expect(page.getByRole("heading", { name: example.codeHeading })).toBeVisible();
    await completeRecording(page);
    const upload = page.getByRole("button", { name: "Upload video" });
    await upload.click();

    await expect(page.getByText("Feedback received")).toBeVisible();
    await expect(upload).toBeDisabled();
    await upload.click({ force: true });
    await page.getByRole("button", { name: "Record another" }).click();
    await expect(page.getByRole("button", { name: "Record screen" })).toBeEnabled();
  });
}

test("React launcher closes with Escape and restores focus", async ({ page }) => {
  await openExample(page, "http://127.0.0.1:4301");
  const launcher = page.getByRole("button", { name: "Report a problem" });
  await launcher.click();
  await expect(page.getByRole("dialog", { name: "Report a problem" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Report a problem" })).toHaveCount(0);
  await expect(launcher).toBeFocused();
});

test("Pro example loads its temporary license and completes the paid flow", async ({ page }) => {
  const paidLicense = await paidLicensePromise;
  await page.route("https://www.feedclip.dev/api/feedclip/demo-license", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(paidLicense) })
  );
  await openExample(page, "http://127.0.0.1:4304");

  await expect(page.getByRole("button", { name: "Report a problem" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "React · Pro" })).toBeVisible();
  await completeRecording(page);
  await expect(page.getByText("Paid", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Upload video" }).click();
  await expect(page.getByText("Feedback received")).toBeVisible();
});

test("Pro example recovers after the license endpoint fails", async ({ page }) => {
  const paidLicense = await paidLicensePromise;
  const licenseUrl = "https://www.feedclip.dev/api/feedclip/demo-license";
  await page.route(licenseUrl, (route) =>
    route.fulfill({ status: 503, body: "unavailable" })
  );
  await openExample(page, "http://127.0.0.1:4304");

  await expect(page.getByRole("alert")).toContainText("Demo license did not load");
  await page.unroute(licenseUrl);
  await page.route(licenseUrl, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(paidLicense) })
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Report a problem" })).toBeVisible();
});

test("Cloud example uploads, renders its result, and deletes the submission", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          (globalThis as typeof globalThis & { __copiedMarkdown?: string }).__copiedMarkdown = value;
        },
      },
    });
  });
  const paidLicense = await paidLicensePromise;
  await page.route("https://www.feedclip.dev/api/feedclip/demo-license", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(paidLicense) })
  );
  await page.route("https://www.feedclip.dev/api/feedclip/demo-token", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ token: "e2e-token" }) })
  );
  await page.route("https://api.feedclip.dev/v1/submissions", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        feedbackId: "cloud-e2e",
        status: "received",
        attachments: [{
          kind: "video",
          fileName: "feedback.webm",
          mediaType: "video/webm",
          size: 2048,
          url: "https://api.feedclip.dev/v1/submissions/cloud-e2e/files/video",
        }],
      }),
    })
  );
  await page.route("https://api.feedclip.dev/v1/submissions/cloud-e2e", (route) =>
    route.fulfill({ status: 204, body: "" })
  );
  await openExample(page, "http://127.0.0.1:4305");
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("button", { name: "Report a problem" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "React · Cloud" })).toBeVisible();
  await completeRecording(page);
  await expect(page.getByText("Paid", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Upload video" }).click();

  await expect(page.getByText("Sample Cloud issue export", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Uploaded to the private Cloud demo bucket/)).toBeVisible();
  await expect(page.getByLabel("Private feedback attachments")).toHaveCount(0);
  await expect(page.locator('a[href*="/v1/submissions/cloud-e2e/files/"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Copy Markdown" }).click();
  const copiedMarkdown = await page.evaluate(() =>
    (globalThis as typeof globalThis & { __copiedMarkdown?: string }).__copiedMarkdown
  );
  expect(copiedMarkdown).toContain("## Customer report");
  expect(copiedMarkdown).toContain("## Submission metadata");
  expect(copiedMarkdown).toContain("**FeedClip ID:** `cloud-e2e`");
  expect(copiedMarkdown).toContain("**Demo source:** react-cloud-demo");
  expect(copiedMarkdown).toContain("## Expected behavior");
  expect(copiedMarkdown).toContain("## Actual behavior");
  expect(copiedMarkdown).toContain("## Environment");
  expect(copiedMarkdown).toContain("**Viewport:**");
  expect(copiedMarkdown).toContain("## Evidence");
  expect(copiedMarkdown).toContain("**Video:**");
  expect(copiedMarkdown).toContain("## Visual notes");
  expect(copiedMarkdown).toContain("No visual markers were added");
  expect(copiedMarkdown).toContain("Decide whether a screenshot marker is needed");
  expect(copiedMarkdown).not.toContain("Review every visual marker");
  expect(copiedMarkdown).toContain("## Privacy note");
  expect(copiedMarkdown).not.toContain("e2e-token");
  await page.getByRole("button", { name: "Copy compact bug report" }).click();
  const copiedCompactReport = await page.evaluate(() =>
    (globalThis as typeof globalThis & { __copiedMarkdown?: string }).__copiedMarkdown
  );
  expect(copiedCompactReport).toContain("Add the customer report and, when useful, visual markers");
  expect(copiedCompactReport).toMatch(/Chrome [\d.]+/);
  expect(copiedCompactReport).not.toContain("Current browser");
  await page.getByRole("button", { name: "Copy QA checklist" }).click();
  const copiedChecklist = await page.evaluate(() =>
    (globalThis as typeof globalThis & { __copiedMarkdown?: string }).__copiedMarkdown
  );
  expect(copiedChecklist).toContain("Reproduce: Open the React Cloud demo");
  expect(copiedChecklist).toContain("Watch the uploaded recording");
  expect(copiedChecklist).toContain("Confirm whether a visual marker is needed");
  expect(copiedChecklist).toContain("Confirm impact, reproducibility, priority, and engineering owner");
  expect(copiedChecklist).toContain("FeedClip ID cloud-e2e");
  expect(copiedChecklist).toContain("Verify environment:");
  expect(copiedChecklist).not.toContain("e2e-token");
  await page.getByRole("button", { name: "Delete my demo submission" }).click();
  await expect(page.getByText("Submission deleted from the Cloud demo.")).toBeVisible();
});

test("Cloud example reports a failed upload and leaves retry available", async ({ page }) => {
  const paidLicense = await paidLicensePromise;
  await page.route("https://www.feedclip.dev/api/feedclip/demo-license", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(paidLicense) })
  );
  await page.route("https://www.feedclip.dev/api/feedclip/demo-token", (route) =>
    route.fulfill({ status: 503, body: "unavailable" })
  );
  await openExample(page, "http://127.0.0.1:4305");
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("button", { name: "Report a problem" })).toBeVisible();
  await completeRecording(page);
  await expect(page.getByText("Paid", { exact: true })).toBeVisible();
  const upload = page.getByRole("button", { name: "Upload video" });
  await upload.click();

  await expect(page.getByRole("alert")).toContainText("Error uploading video");
  await expect(upload).toBeEnabled();
});
