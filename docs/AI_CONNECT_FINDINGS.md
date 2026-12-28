# AI Connect findings

Bugs found in AI Connect while building this demo.

## The chat panel adds a second banner landmark to the page

**Version:** `@tensorpass/aiconnect-react` 0.1.28

**What happens:** while the chat panel is open, assistive technology finds two page banners: the site's own header and
the header of the chat. A screen reader user who jumps between the areas of the page lands on a "banner" that is not one.

**Why:** the chat's frame starts with a `<header>`. Inside a plain `<section>`, a header is only a header. The panel's
`<section>` has `role="dialog"`, and a dialog does not limit a header in that way, so the browser treats it as the
page's banner.

**Steps to see it:**

1. Render a page with a `<header>` of its own and `AiChatPanel`.
2. Open the panel.
3. Look at the accessibility tree in Chrome's developer tools: it has two `banner` entries. axe reports
   `landmark-no-duplicate-banner` and `landmark-unique`.

**Possible fix:** use a `<div>` for the chat's header. It already has a heading that names the dialog.

**In this project:** the accessibility test of the open chat leaves those two rules out, and runs every other one.

## The second line of a choice in the connect window has too little contrast

**Version:** `@tensorpass/aiconnect-react` 0.1.28

**What happens:** in the window where a visitor picks their AI, axe reports `color-contrast` for the small lines "5 free
answers a week" and, on this site's accent colour, "The accounts you added there".

**Why:** the line is drawn at 80% opacity over a colour that has little contrast to spare.

**In this project:** our styles draw those lines at full strength.
