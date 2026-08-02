<script setup lang="ts">
import { computed } from "vue";
import { FeedClipLauncherVue } from "@feedclip/sdk/vue";
import { createIndexedDbFeedbackStore } from "@feedclip/sdk";
import "@feedclip/sdk/style.css";

const isEmbedded = computed(() => typeof window !== "undefined" && window.parent !== window);
const vueCode = `<script setup lang="ts">\nimport { FeedClipLauncherVue } from "@feedclip/sdk/vue";\nimport "@feedclip/sdk/style.css";\n\nconst config = {\n  onSubmit: saveFeedback,\n};\n<\/script>\n\n<FeedClipLauncherVue\n  :config="config"\n  label="Report a problem"\n  position="bottom-right"\n/>`;

const config = {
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
    source: "vue-stackblitz-example",
    plan: "demo",
  }),
  onSubmit: createIndexedDbFeedbackStore({
    databaseName: "feedclip-vue-free-example",
  }),
};
</script>

<template>
  <main class="demo-shell">
    <aside v-if="isEmbedded" class="embedded-preview-notice" role="note">
      <strong>Screen recording needs a standalone tab.</strong>
      <p>StackBlitz blocks screen sharing inside its embedded preview. Use the StackBlitz preview toolbar&apos;s <b>Open preview in a new tab</b> button, then choose <b>Record screen</b> again.</p>
    </aside>
    <section class="demo-copy">
      <a class="brand-link" href="https://www.feedclip.dev" target="_blank" rel="noreferrer">
        <span class="brand-mark" aria-hidden="true">
          <span class="brand-dot"></span>
        </span>
        feedclip
      </a>
      <span class="eyebrow">Vue 3 example</span>
      <h1>Video feedback inside your Vue product.</h1>
      <p>
        The Vue lifecycle adapter renders the same tested capture engine and
        reacts to config changes. Submissions stay in local IndexedDB.
      </p>
      <ul>
        <li>No account or backend required</li>
        <li>Reactive configuration</li>
        <li>Automatic cleanup on unmount</li>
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
    <FeedClipLauncherVue :config="config" label="Report a problem" position="bottom-right" />
    <section class="code-panel" aria-labelledby="code-heading">
      <div class="code-panel-heading">
        <div><span class="code-kicker">Copy this integration</span><h2 id="code-heading">Vue 3 · Free SDK</h2></div>
        <a href="https://www.npmjs.com/package/@feedclip/sdk" target="_blank" rel="noreferrer">npm package ↗</a>
      </div>
      <pre><code>{{ vueCode }}</code></pre>
    </section>
  </main>
</template>
