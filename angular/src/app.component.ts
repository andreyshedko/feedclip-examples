import { Component } from "@angular/core";
import { FeedClipAngularLauncherComponent } from "@feedclip/sdk/angular";
import { createIndexedDbFeedbackStore } from "@feedclip/sdk";

@Component({
  selector: "app-root",
  standalone: true,
  imports: [FeedClipAngularLauncherComponent],
  template: `
    <main class="demo-shell">
      @if (isEmbedded) {
        <aside class="embedded-preview-notice" role="note">
          <strong>Screen recording needs a standalone tab.</strong>
          <p>StackBlitz blocks screen sharing inside its embedded preview. Use the StackBlitz preview toolbar&apos;s <b>Open preview in a new tab</b> button, then choose <b>Record screen</b> again.</p>
        </aside>
      }
      <section class="demo-copy">
        <a class="brand-link" href="https://www.feedclip.dev" target="_blank" rel="noreferrer">
          <span class="brand-mark" aria-hidden="true">
            <span class="brand-dot"></span>
          </span>
          feedclip
        </a>
        <span class="eyebrow">Angular 21 example</span>
        <h1>Drop video feedback into an Angular product.</h1>
        <p>
          The standalone adapter handles mount, config updates, and cleanup.
          Submissions stay in local IndexedDB.
        </p>
        <ul>
          <li>No account or backend required</li>
          <li>Standalone Angular component</li>
          <li>Strict TypeScript configuration</li>
        </ul>
      </section>

      <section class="demo-product" aria-label="Example SaaS product">
        <header class="demo-product-header"><strong>Northstar Billing</strong><span>Workspace settings</span></header>
        <div class="demo-product-body">
          <span class="product-kicker">Demo product</span>
          <h2>Billing overview</h2>
          <p>Manage your plan, invoices, and payment method.</p>
          <div class="product-plan"><div><span>Current plan</span><strong>Starter</strong></div><button type="button">Upgrade plan</button></div>
        </div>
        <p class="product-hint">Use “Report a problem” in the bottom-right corner.</p>
      </section>
      <feedclip-launcher [config]="config" label="Report a problem" position="bottom-right" />
      <section class="code-panel" aria-labelledby="code-heading">
        <div class="code-panel-heading">
          <div><span class="code-kicker">Copy this integration</span><h2 id="code-heading">Angular · Free SDK</h2></div>
          <a href="https://www.npmjs.com/package/@feedclip/sdk" target="_blank" rel="noreferrer">npm package ↗</a>
        </div>
        <pre><code>{{ angularCode }}</code></pre>
      </section>
    </main>
  `,
})
export class AppComponent {
  readonly isEmbedded = typeof window !== "undefined" && window.parent !== window;
  readonly angularCode = `import { FeedClipAngularLauncherComponent } from "@feedclip/sdk/angular";\n\n@Component({\n  imports: [FeedClipAngularLauncherComponent],\n  template: \`<feedclip-launcher\n    [config]="config"\n    label="Report a problem"\n    position="bottom-right"\n  />\`,\n})\nexport class AppComponent {\n  config = { onSubmit: saveFeedback };\n}`;
  readonly config = {
    locale: "en-US" as const,
    maxDurationMilliSeconds: 60_000,
    maxFileSize: 100_000_000,
    defaultVideoFileExtension: "webm" as const,
    defaultVideoFileNameStyle: "ISO 8601" as const,
    privacyNotice: {
      url: "https://github.com/andreyshedko/feedclip",
      label: "How this demo handles data",
    },
    getContext: () => ({
      source: "angular-stackblitz-example",
      plan: "demo",
    }),
    onSubmit: createIndexedDbFeedbackStore({
      databaseName: "feedclip-angular-free-example",
    }),
  };
}
