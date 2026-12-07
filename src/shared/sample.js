// Sample backlog: a realistic mix of ready and messy issues. Used by the public preview
// (mock.js) and by "Load sample backlog" in Jira, so judges and new users see Refinery at work.
// Row: [key, type, summary, owner index or null, story points, labels, components, parent, links, days since update, description]
export const SAMPLE_PEOPLE = ['Amara Okafor', 'Diego Santos', 'Priya Raman', 'Lena Fischer', 'Kenji Watanabe', null];

export const SAMPLE_LABEL = 'refinery-sample';

export const SAMPLE_ROWS = [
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
