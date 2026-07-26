import {
  createFeedbackEndpointTransport,
  type FeedbackReceipt,
  type FeedbackSubmission,
} from "@feedclip/sdk";

const tokenEndpoint = "https://www.feedclip.dev/api/feedclip/demo-token";
const submissionEndpoint = "https://api.feedclip.dev/v1/submissions";

export type CloudSubmissionAccess = {
  feedbackId: string;
  token: string;
};

const formatBytes = (size: number): string =>
  size < 1024
    ? `${size} B`
    : size < 1024 * 1024
      ? `${(size / 1024).toFixed(1)} KB`
      : `${(size / 1024 / 1024).toFixed(1)} MB`;

const evidenceLine = (label: string, file?: File): string | undefined =>
  file
    ? `- **${label}:** ${file.name || "unnamed file"} (${file.type || "unknown media type"}, ${formatBytes(file.size)})`
    : undefined;

const browserLabel = (userAgent: string): string => {
  const version = (pattern: RegExp, name: string) => {
    const value = userAgent.match(pattern)?.[1];
    return value ? `${name} ${value}` : undefined;
  };
  return (
    version(/Edg\/([\d.]+)/, "Edge") ||
    version(/Firefox\/([\d.]+)/, "Firefox") ||
    version(/(?:Chrome|CriOS)\/([\d.]+)/, "Chrome") ||
    version(/Version\/([\d.]+).*Safari/, "Safari") ||
    "Unknown browser"
  );
};

const operatingSystemLabel = (userAgent: string): string => {
  if (/Windows NT/.test(userAgent)) return "Windows";
  if (/Android/.test(userAgent)) return "Android";
  if (/(iPhone|iPad|iPod)/.test(userAgent)) return "iOS";
  if (/Mac OS X/.test(userAgent)) return "macOS";
  if (/Linux/.test(userAgent)) return "Linux";
  return "Unknown OS";
};

export const buildSampleIssueMarkdown = (
  submission: FeedbackSubmission,
  receipt: FeedbackReceipt
): string => {
  const customerReport =
    submission.description.trim() ||
    "No written customer report was provided. The public Cloud demo upload completed successfully.";
  const viewport = submission.context.viewport;
  const evidence = [
    evidenceLine("Video", submission.video),
    evidenceLine("Screenshot", submission.screenshot),
    evidenceLine("Thumbnail", submission.thumbnail),
  ].filter((line): line is string => Boolean(line));
  const visualNotes = submission.visualNotes?.map(
    (note, index) =>
      `${index + 1}. Marker ${index + 1} — ${Math.round(note.x * 100)}% × ${Math.round(note.y * 100)}%${note.label ? ` — ${note.label}` : ""}`
  ) ?? [];
  const source =
    typeof submission.customContext?.source === "string"
      ? submission.customContext.source
      : "react-cloud-demo";
  const plan =
    typeof submission.customContext?.plan === "string"
      ? submission.customContext.plan
      : "cloud";

  return [
    "# Sample Cloud issue export",
    "",
    "> OpenAI analysis is disabled for the public demo. This deterministic sample shows the structure a production Cloud report can provide without exposing a real AI result.",
    "",
    "## Customer report",
    customerReport,
    "",
    "## Triage",
    `- **Category:** ${submission.kind}`,
    "- **Priority:** medium",
    "- **Sentiment:** neutral",
    "- **Impact:** degrades_workflow",
    "- **Reproducibility:** unknown",
    "- **Suggested owner:** product-engineering",
    "",
    "## Reproduction steps",
    "1. Open the React Cloud demo.",
    "2. Record the affected browser flow.",
    "3. Add the customer report and, when useful, visual markers.",
    "4. Upload the submission to the private demo bucket.",
    "5. Review the recording and environment below.",
    "",
    "## Expected behavior",
    "Production Cloud projects process the recording and return a private, issue-ready report with AI-assisted analysis.",
    "",
    "## Actual behavior",
    "The public demo keeps OpenAI disabled and returns this safe deterministic sample after the upload succeeds.",
    "",
    "## Recommended next actions",
    "- [ ] Watch the uploaded recording from beginning to end.",
    "- [ ] Reproduce the flow using the same URL, browser context, viewport, language, and timezone.",
    ...(visualNotes.length > 0
      ? ["- [ ] Review every visual marker against the attached frame."]
      : ["- [ ] Decide whether a screenshot marker is needed to identify the affected area."]),
    "- [ ] Confirm impact, reproducibility, and engineering owner.",
    "- [ ] Replace the sample expected/actual behavior with the customer's exact outcome.",
    "- [ ] Create or link the tracker issue and include the FeedClip submission ID.",
    "",
    "## Submission metadata",
    `- **FeedClip ID:** \`${receipt.feedbackId}\``,
    `- **Created:** ${submission.createdAt}`,
    `- **Feedback type:** ${submission.kind}`,
    `- **Upload status:** ${receipt.status}`,
    `- **Demo source:** ${source}`,
    `- **Plan:** ${plan}`,
    "",
    "## Environment",
    `- **Page:** ${submission.context.title || "Untitled page"} — ${submission.context.url}`,
    `- **User agent:** ${submission.context.userAgent}`,
    `- **Viewport:** ${viewport.width} × ${viewport.height} @ ${viewport.devicePixelRatio}x`,
    `- **Language / timezone:** ${submission.context.language} / ${submission.context.timezone}`,
    ...(submission.context.referrer
      ? [`- **Referrer:** ${submission.context.referrer}`]
      : []),
    "",
    "## Evidence",
    ...evidence,
    "- Private evidence is retained by the public demo for up to 24 hours and is not linked from this copied report.",
    "",
    "## Visual notes",
    ...(visualNotes.length > 0
      ? visualNotes
      : ["No visual markers were added to this submission."]),
    "",
    "## Suggested labels",
    "`feedclip-cloud` `demo` `customer-feedback` `needs-triage`",
    "",
    "## Privacy note",
    "This public demo does not expose permanent project credentials, private object keys, or storage URLs in the browser or copied report.",
  ].join("\n");
};

const sampleCompletedReceipt = (
  submission: FeedbackSubmission,
  receipt: FeedbackReceipt
): FeedbackReceipt => {
  const summary =
    submission.description.trim() ||
    "No written customer report was provided. The public Cloud demo upload completed successfully.";
  const completedReceipt = { ...receipt, status: "completed" as const };
  const issueMarkdown = buildSampleIssueMarkdown(submission, completedReceipt);

  return {
    ...completedReceipt,
    // Cloud attachment endpoints require an authorization header. A normal
    // browser link cannot add that header, so exposing receipt URLs here would
    // create a broken link and encourage credentials in query strings. The
    // copied report still contains safe attachment metadata; private playback
    // belongs in the authenticated Cloud Inbox.
    attachments: undefined,
    analysis: {
      title: "Sample Cloud issue export",
      summary,
      category: submission.kind,
      priority: "medium",
      sentiment: "neutral",
      triage: {
        impact: "degrades_workflow",
        reproducibility: "unknown",
        suggestedOwner: "product-engineering",
      },
      nextActions: [
        "Watch the uploaded recording from beginning to end",
        "Reproduce the flow using the captured URL, viewport, language, and timezone",
        submission.visualNotes?.length
          ? `Review all ${submission.visualNotes.length} visual markers against the attached frame`
          : "Confirm whether a visual marker is needed for the reported problem",
        "Confirm impact, reproducibility, priority, and engineering owner",
        "Replace the sample expected and actual behavior with the customer's exact outcome",
        `Create or link the tracker issue and include FeedClip ID ${receipt.feedbackId}`,
      ],
      reproductionSteps: [
        "Open the React Cloud demo",
        "Record the affected browser flow",
        "Add the customer report and, when useful, visual markers",
        "Upload the submission to the private demo bucket",
        "Review the recording and captured environment before creating the tracker issue",
      ],
      expectedBehavior:
        "Production Cloud projects process the recording and return a private, issue-ready report with AI-assisted analysis.",
      actualBehavior:
        "The public demo keeps OpenAI disabled and returns a safe deterministic sample after upload.",
      labels: ["feedclip-cloud", "demo", "customer-feedback", "needs-triage"],
      issueMarkdown,
      environment: {
        pageUrl: submission.context.url,
        pageTitle: submission.context.title,
        browser: browserLabel(submission.context.userAgent),
        operatingSystem: operatingSystemLabel(submission.context.userAgent),
        viewport: submission.context.viewport,
        language: submission.context.language,
        timezone: submission.context.timezone,
      },
    },
  };
};

export const submitToFeedClipCloud = async (
  submission: FeedbackSubmission,
  onProgress?: (percent: number) => void,
  onStored?: (access: CloudSubmissionAccess) => void
): Promise<FeedbackReceipt> => {
  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ feedbackId: submission.id }),
  });
  if (!response.ok) {
    throw new Error("Could not create a secure Cloud demo token");
  }

  const { token } = (await response.json()) as { token: string };
  const receipt = await createFeedbackEndpointTransport({
    endpoint: submissionEndpoint,
    headers: { Authorization: `Bearer ${token}` },
  })(submission, onProgress);
  onStored?.({ feedbackId: receipt.feedbackId, token });
  return sampleCompletedReceipt(submission, receipt);
};

export const deleteCloudSubmission = async ({
  feedbackId,
  token,
}: CloudSubmissionAccess): Promise<void> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15_000);
  const response = await fetch(
    `${submissionEndpoint}/${encodeURIComponent(feedbackId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }
  ).finally(() => window.clearTimeout(timeout));
  if (!response.ok && response.status !== 404) {
    const message = await response.text().catch(() => "");
    throw new Error(
      message || `Could not delete the Cloud demo submission (${response.status})`
    );
  }
};
