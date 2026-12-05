// In-browser simulation of the Forge backend, used for the public preview and local development.
// It runs the exact same scoring engine as production, on a realistic sample backlog.
import { scoreIssue, summarizeBacklog, mergeConfig } from '../../../src/shared/score.js';
import { fallbackAssist } from '../../../src/shared/assist.js';

const DAY = 86400000;
const ago = (d) => new Date(Date.now() - d * DAY).toISOString();
const PEOPLE = ['Amara Okafor', 'Diego Santos', 'Priya Raman', 'Lena Fischer', 'Kenji Watanabe', null];

const RAW = [
  ['HEL-214', 'Story', 'Add saved payment methods to checkout', 1, 5, ['payments'], ['Checkout'], 'HEL-180', 0, 3,
    'Returning customers have to re-enter their card every time they buy something, which is slow and annoying. We should let users save cards so checkout is faster and easier. Should work with the existing payment provider and support various card types.'],
  ['HEL-221', 'Story', 'Show order tracking timeline on the order details screen', 0, 3, ['orders'], ['Orders'], 'HEL-181', 1, 2,
    'As a customer I want to see where my order is so I do not have to contact support.\n\n## Acceptance criteria\n- [ ] Given an order with tracking events, when I open order details, then I see a vertical timeline with timestamps in my local time zone\n- [ ] Given an order without a carrier yet, when I open details, then I see "Preparing your order" with the expected dispatch date\n- [ ] Given the carrier API is down, when I open details, then the last known status is shown with a retry link\n\nDesigns: Figma "Order details v3". Carrier events come from the existing shipments service.'],
  ['HEL-198', 'Bug', 'App crashes when uploading a profile photo on Android 15', 2, 2, ['crash'], ['Profile'], null, 1, 1,
    '## Steps to reproduce\n1. Open Profile\n2. Tap the avatar and choose "Upload photo"\n3. Pick an image larger than 8 MB from the gallery\n\n## Expected result\nThe image is resized and uploaded.\n\n## Actual result\nThe app closes immediately. Crashlytics shows OutOfMemoryError in ImageCompressor.\n\n## Environment\nAndroid 15, Pixel 8 and Galaxy S24, app 4.12.0'],
  ['HEL-230', 'Story', 'Improve search', 5, null, [], [], null, 0, 6, 'Search is not great, make it better and faster. Users complain.'],
  ['HEL-205', 'Story', 'Biometric login with Face ID and fingerprint', 3, 8, ['auth', 'security'], ['Auth'], 'HEL-176', 2, 4,
    'Allow users to sign in with Face ID / Touch ID on iOS and BiometricPrompt on Android after their first password login.\n\n## Acceptance criteria\n- [ ] Given biometrics are enrolled, when I enable "Sign in with Face ID" in settings, then the next launch unlocks with biometrics\n- [ ] Given three failed biometric attempts, when I retry, then I fall back to my password\n- [ ] Given I change my password on another device, when I open the app, then biometric login is disabled until I sign in again\n\nRefresh tokens are stored in the Keychain / Android Keystore. Security review required (see HEL-176).'],
  ['HEL-233', 'Task', 'Update dependencies', 4, 2, [], [], null, 0, 9, 'Update stuff in package.json, there are some old things. Maybe also fix the warnings etc.'],
  ['HEL-219', 'Story', 'Push notification preferences per category', 2, 5, ['notifications'], ['Settings'], 'HEL-182', 0, 5,
    'Users want to choose which notifications they get. Categories: order updates, promotions, account security. Security notifications cannot be turned off. Preferences sync across devices through the profile API. Should be intuitive.'],
  ['HEL-241', 'Bug', 'Wrong currency symbol shown for Swiss users', 5, null, ['i18n'], [], null, 0, 12, 'Swiss users see the wrong currency symbol on the cart.'],
  ['HEL-212', 'Story', 'Referral program: invite a friend and both get credit, track invites, show leaderboard and send reminder emails', 1, 21, ['growth'], ['Growth'], 'HEL-183', 0, 7,
    'Build the whole referral program. Users can invite friends by link or contacts, both get $10 credit after the first order, there is a page that tracks invites, a monthly leaderboard, reminder emails after 3 and 7 days, fraud checks, admin reporting and analytics events. Depends on the credits service being finished first.'],
  ['HEL-226', 'Story', 'Dark mode for the whole app', 3, 8, ['ui'], ['Design system'], 'HEL-184', 1, 3,
    'Support the system dark mode setting on iOS and Android using the design-system color tokens.\n\n## Acceptance criteria\n- [ ] Given the OS is in dark mode, when I open the app, then every screen uses dark tokens with AA contrast\n- [ ] Given I pick "Light" in app settings, when the OS is dark, then the app stays light\n- [ ] Images and illustrations have dark variants or a neutral backdrop'],
  ['HEL-237', 'Task', 'Set up synthetic monitoring for checkout API', 4, 3, ['observability'], ['Platform'], null, 0, 2,
    'Add Datadog synthetic tests for POST /checkout and GET /cart every 5 minutes from 3 regions. Alert #payments-oncall when p95 > 800 ms for 10 minutes or error rate > 2%.\n\nDone when: tests run in production, alerts route to PagerDuty, and the runbook link is in the monitor description.'],
  ['HEL-244', 'Story', 'Wishlist', 5, null, [], [], null, 0, 15, ''],
  ['HEL-203', 'Bug', 'Promo code field accepts expired codes', 0, 1, ['payments'], ['Checkout'], null, 1, 2,
    '## Steps to reproduce\n1. Add any item to cart\n2. Enter promo code SUMMER23 (expired 2023-09-30)\n3. Tap Apply\n\n## Expected result\n"This code has expired" error, no discount.\n\n## Actual result\n15% discount is applied and the order can be placed.\n\n## Environment\niOS 18 and Android 15, app 4.12.0, production'],
  ['HEL-228', 'Story', 'Guest checkout without creating an account', 1, 5, ['checkout'], ['Checkout'], 'HEL-180', 0, 4,
    'Let people buy without signing up. Collect email for the receipt. After purchase offer to create an account with one tap. Need to handle the case where the email already has an account somehow.'],
  ['HEL-247', 'Task', 'Investigate slow app start', 2, null, ['performance'], [], null, 0, 30, 'App start feels slow on older phones. Look into it.'],
  ['HEL-210', 'Story', 'Reorder a previous order in one tap', 0, 3, ['orders'], ['Orders'], 'HEL-181', 0, 6,
    'From order history, a "Buy again" button adds all available items from that order to the cart.\n\n## Acceptance criteria\n- [ ] Given a past order, when I tap Buy again, then available items are added with the same quantities\n- [ ] Given some items are out of stock, when I tap Buy again, then I see which items were skipped'],
  ['HEL-251', 'Bug', 'Logout button sometimes does nothing', null, null, [], [], null, 0, 40, 'Sometimes logout does not work. Not sure when.'],
  ['HEL-216', 'Story', 'Apple Pay and Google Pay at checkout', 1, 8, ['payments'], ['Checkout'], 'HEL-180', 1, 8,
    'Add wallet payments to checkout using the payment provider SDK.\n\n## Acceptance criteria\n- [ ] Given a supported device with a card in the wallet, when I reach payment, then Apple Pay / Google Pay is the first option\n- [ ] Given the wallet sheet is cancelled, when I return, then my cart and address are unchanged\n- [ ] Given a declined wallet payment, when it fails, then I see the provider error and can choose another method'],
  ['HEL-255', 'Story', 'Accessibility audit fixes for VoiceOver on product pages', 3, 5, ['a11y'], ['Catalog'], null, 0, 120,
    'Fix the issues from the accessibility audit: product images missing labels, price not read with currency, add to cart button not focusable in some cases. See audit doc.'],
  ['HEL-239', 'Task', 'Migrate analytics events to the new tracking plan', 4, 5, ['analytics'], ['Platform'], null, 0, 10,
    'Rename events to the new tracking plan naming convention and remove deprecated events. Mapping table is in Confluence "Tracking plan 2026". Coordinate with data team before release, probably after their pipeline change is done.'],
  ['HEL-258', 'Story', 'Store locator with map and opening hours', null, 5, ['stores'], [], null, 0, 20, 'Show nearby stores on a map with opening hours and directions.'],
  ['HEL-262', 'Bug', 'Cart badge count not updated after removing item', 0, 1, ['cart'], ['Checkout'], null, 0, 1,
    '## Steps to reproduce\n1. Add 2 items to cart\n2. Open cart and remove one\n3. Go back to the home tab\n\n## Expected result\nBadge shows 1.\n\n## Actual result\nBadge still shows 2 until the app restarts.'],
];

let ISSUES = RAW.map(([key, type, summary, who, sp, labels, components, parent, links, days, desc], i) => ({
  key, id: String(10000 + i), summary, type, isSubtask: false,
  assignee: who === null ? null : PEOPLE[who], storyPoints: sp, labels, components, parent, links,
  updated: ago(days), status: i % 5 === 0 ? 'In Refinement' : 'To Do', statusCategory: 'new', priority: i % 3 ? 'Medium' : 'High',
  descriptionText: desc, projectKey: 'HEL', typeIcon: null,
}));

let CONFIG = mergeConfig(null);
const DEMO_ISSUE = 'HEL-214';

function history() {
  const pts = [];
  for (let d = 34; d >= 1; d--) {
    const t = 34 - d;
    const health = Math.round(41 + t * 0.62 + Math.sin(t / 2.3) * 2.5);
    const readyPct = Math.round(18 + t * 0.55 + Math.cos(t / 3) * 2);
    pts.push({ day: new Date(Date.now() - d * DAY).toISOString().slice(0, 10), health, readyPct, count: 22, ready: Math.round(22 * readyPct / 100) });
  }
  return pts;
}
const HISTORY = history();

const light = (issue, r) => ({
  key: issue.key, summary: issue.summary, type: issue.type, typeIcon: issue.typeIcon, assignee: issue.assignee,
  assigneeAvatar: null, storyPoints: issue.storyPoints, status: issue.status, priority: issue.priority,
  score: r.score, ready: r.ready, level: r.level, topGap: r.gaps[0] ? { id: r.gaps[0].id, label: r.gaps[0].label, fix: r.gaps[0].fix } : null,
  gaps: r.gaps.slice(0, 4).map((g) => g.label),
  c: r.checks.map((c) => [c.id, c.weight, c.earned, c.status]),
});

const AI = {
  acceptance: {
    markdown: '## Acceptance criteria\n- [ ] Given a signed-in customer paying by card, when they tick "Save this card" and the payment succeeds, then the card is tokenized with the existing payment provider and listed under Saved payment methods\n- [ ] Given a customer with saved cards, when they reach the payment step, then their default card is preselected and they can pay with a single tap plus CVC\n- [ ] Given a saved card that has expired, when checkout loads, then it is shown as "Expired" and cannot be selected\n- [ ] Given a customer removes a saved card, when they confirm, then the token is deleted at the provider and the card disappears on all devices\n- [ ] Visa, Mastercard and Amex are supported; no raw card data is stored on our servers (PCI SAQ-A remains valid)',
  },
  rewrite: {
    summary: 'Let returning customers pay with a saved card',
    markdown: '## Context\nReturning customers re-enter their card on every purchase. Checkout abandonment for returning users is the top complaint in app reviews.\n\n## Goal\nReturning customers can save a card once and pay with it in a single tap.\n\n## Scope\n- Save a card after a successful payment (opt-in)\n- Choose a default card; select saved cards at checkout\n- Remove saved cards\n\n## Out of scope\n- Wallet payments (covered by HEL-216)\n- Editing card details (remove and re-add instead)\n\n## Acceptance criteria\n- [ ] Given a successful card payment, when "Save this card" is ticked, then the tokenized card appears under Saved payment methods\n- [ ] Given saved cards, when I reach payment, then my default card is preselected\n- [ ] Given an expired card, when checkout loads, then it is marked Expired and cannot be selected\n\n## Notes\n- Use the existing payment provider vault; no raw card data on our servers\n- Supported networks: Visa, Mastercard, Amex',
  },
  split: {
    subtasks: [
      { summary: 'Save card after successful payment (opt-in)', description: 'Checkbox on the payment step, tokenize via the provider vault, persist the token reference.' },
      { summary: 'Select a saved card at checkout', description: 'List saved cards, preselect default, CVC re-entry, expired-card state.' },
      { summary: 'Manage saved payment methods in settings', description: 'View, set default and remove cards; removal deletes the provider token.' },
      { summary: 'Analytics and staged rollout for saved cards', description: 'Events for save/select/remove, feature flag, 10% to 100% rollout plan.' },
    ],
  },
  clarify: {
    questions: [
      'Which card networks must be supported at launch: Visa, Mastercard and Amex only, or local schemes too?',
      'Should saving a card be opt-in (checkbox) or the default for signed-in customers?',
      'Do we require CVC re-entry when paying with a saved card, or is 3-D Secure enough?',
      'How many saved cards can a customer keep, and can they set a default?',
      'Are saved cards shared with the web store through the same customer account?',
    ],
  },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const find = (key) => ISSUES.find((i) => i.key === key);

function issueReport(key) {
  const issue = find(key);
  const report = scoreIssue(issue, CONFIG);
  return { issue, report, config: CONFIG };
}

export function mockContext() {
  const params = new URLSearchParams(location.search);
  const view = params.get('view') === 'panel' ? 'panel' : 'dashboard';
  return {
    moduleKey: view === 'panel' ? 'refinery-panel' : 'refinery-dashboard',
    siteUrl: 'https://your-site.atlassian.net',
    extension: view === 'panel' ? { issue: { key: params.get('issue') || DEMO_ISSUE, type: 'Story' }, project: { key: 'HEL' } } : { project: { key: 'HEL' } },
    preview: true,
  };
}

export async function mockInvoke(fn, payload) {
  const key = payload.issueKey || DEMO_ISSUE;
  switch (fn) {
    case 'getIssueReport':
      await sleep(350);
      return issueReport(key);
    case 'runAssist': {
      await sleep(900 + Math.random() * 500);
      const t0 = performance.now();
      const out = key === DEMO_ISSUE && AI[payload.kind] ? JSON.parse(JSON.stringify(AI[payload.kind])) : fallbackAssist(payload.kind, find(key));
      return { ...out, source: key === DEMO_ISSUE ? 'ai' : 'template', model: 'claude (Forge LLM)', ms: Math.round(1100 + performance.now() - t0) };
    }
    case 'applyAssist': {
      await sleep(600);
      const issue = find(key);
      const { kind, result } = payload;
      let message = '';
      if (kind === 'acceptance') { issue.descriptionText += `\n\n${result.markdown}`; message = 'Added to the description.'; }
      if (kind === 'rewrite') { issue.descriptionText = result.markdown; if (result.applySummary && result.summary) issue.summary = result.summary; message = 'Description restructured.'; }
      if (kind === 'split') {
        const chosen = (result.subtasks || []).filter((s) => s.selected !== false);
        const keys = chosen.map((_, i) => `HEL-${300 + i}`);
        issue.links += chosen.length;
        issue.storyPoints = Math.min(issue.storyPoints || 5, 5);
        message = `Created ${keys.length} sub-tasks: ${keys.join(', ')}.`;
      }
      if (kind === 'clarify') message = 'Questions posted as a comment.';
      issue.updated = new Date().toISOString();
      return { message, ...issueReport(key) };
    }
    case 'getBacklogReport': {
      await sleep(700);
      const results = ISSUES.map((i) => scoreIssue(i, CONFIG));
      const summary = summarizeBacklog(results, ISSUES);
      const byKey = Object.fromEntries(ISSUES.map((i) => [i.key, i]));
      const today = { day: new Date().toISOString().slice(0, 10), health: summary.health, readyPct: summary.readyPct, count: summary.count, ready: summary.ready };
      return {
        project: { key: 'HEL', name: 'Helios Mobile', avatar: null },
        config: CONFIG,
        isAdmin: true,
        summary: { ...summary, fixNext: summary.fixNext.map((r) => light(byKey[r.key], r)) },
        issues: results.map((r) => light(byKey[r.key], r)),
        history: [...HISTORY, today],
        scannedAt: new Date().toISOString(),
      };
    }
    case 'saveConfig':
      await sleep(400);
      CONFIG = mergeConfig(payload.config);
      return CONFIG;
    default:
      throw new Error(`Unknown function ${fn}`);
  }
}
