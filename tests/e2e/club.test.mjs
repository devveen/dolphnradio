/**
 * Browser tests for every club flow: forms, threads, the desk with a test
 * admin, the audio players, shareable selections, mobile layout and SEO.
 *
 * They drive the offline preview (tools/offline-preview), which runs the real
 * pages with an in-memory database and a test sign-in, because the desk needs
 * an admin and the preview can make one without real OAuth:
 *
 *   node tools/offline-preview/build.mjs . .preview
 *   node tools/offline-preview/serve.mjs .preview 8090 &
 *   node --test 'tests/e2e/*.test.mjs'
 *
 * BASE_URL points them elsewhere; CHROME_PATH picks the browser binary.
 */
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:8090";
const ADMIN = "desk@dolphnradio.test";

let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    args: ["--autoplay-policy=no-user-gesture-required"],
  });
});
after(() => browser?.close());

/** A fresh visitor: empty database, optional sign-in, no network fonts. */
async function visit(path, { as = null, mobile = false, seed = false } = {}) {
  const context = await browser.newContext(
    mobile
      ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
      : { viewport: { width: 1280, height: 900 } },
  );
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(/fonts\.(googleapis|gstatic)\.com|open\.spotify\.com/, (route) => route.abort());
  await page.goto(`${BASE}/rules`);
  await page.evaluate(
    ({ as, seed }) => {
      window.__harness.reset();
      localStorage.setItem("harness-latency", "40");
      if (seed) window.__harness.seed();
      if (as === "admin") window.__harness.signInAdmin();
      if (as === "member") window.__harness.signInMember();
    },
    { as, seed },
  );
  await page.goto(`${BASE}${path}`);
  page.errors = errors;
  return page;
}

const done = (page) => page.context().close();
const db = (page) => page.evaluate(() => window.__harness.db());
const form = (page, heading) => page.locator("form, section").filter({ has: page.getByRole("heading", { name: heading, exact: true }) }).last();

describe("Join", () => {
  test("a visitor joins and the desk sees them", async () => {
    const page = await visit("/join");
    const join = form(page, "Join");
    await join.getByLabel("Name").fill("Ada Test");
    await join.getByLabel("Email").fill("ADA@Example.test ");
    await join.getByLabel("What you do").fill("Engineer");
    await join.getByRole("button", { name: "Join the club" }).click();
    await page.getByText("The desk has your name.").waitFor();
    const members = (await db(page)).club_members;
    assert.equal(members.length, 1);
    assert.equal(members[0].email, "ada@example.test");
    assert.deepEqual(page.errors, []);
    await done(page);
  });

  test("required fields stop an empty form, the server rejects a bad email", async () => {
    const page = await visit("/join");
    const join = form(page, "Join");
    await join.getByRole("button", { name: "Join the club" }).click();
    assert.equal((await db(page)).club_members.length, 0);
    await join.getByLabel("Name").fill("Ada");
    await join.getByLabel("Email").fill("ada@nowhere");
    await join.getByRole("button", { name: "Join the club" }).click();
    await join.getByRole("alert").waitFor();
    assert.match(await join.getByRole("alert").innerText(), /email/i);
    await done(page);
  });

  test("the bot trap drops a filled hidden field", async () => {
    const page = await visit("/join");
    const join = form(page, "Join");
    await join.getByLabel("Name").fill("Bot");
    await join.getByLabel("Email").fill("bot@example.test");
    await join.locator('input[name="website"]').fill("spam.example", { force: true });
    await join.getByRole("button", { name: "Join the club" }).click();
    await join.getByRole("alert").waitFor();
    assert.equal((await db(page)).club_members.length, 0);
    await done(page);
  });

  test("joining again with the same email does not rewrite someone's name", async () => {
    const page = await visit("/join");
    for (const name of ["First Name", "Someone Else"]) {
      await page.evaluate(() => window.scrollTo(0, 0));
      if (name === "Someone Else") await page.reload();
      const join = form(page, "Join");
      await join.getByLabel("Name").fill(name);
      await join.getByLabel("Email").fill("same@example.test");
      await join.getByRole("button", { name: "Join the club" }).click();
      await page.getByText("The desk has your name.").waitFor();
    }
    const members = (await db(page)).club_members;
    assert.equal(members.length, 1);
    assert.equal(members[0].name, "First Name");
    await done(page);
  });
});

describe("Shared tracks", () => {
  test("a share waits on the desk, then lands on the members' shelf", async () => {
    const page = await visit("/join");
    const share = form(page, "Share a track");
    await share.getByLabel("Name").fill("Tolu Test");
    await share.getByLabel("Email").fill("tolu@example.test");
    await share.getByLabel("Link").fill("https://soundcloud.com/example/test");
    await share.getByLabel("What it is").fill("Test bounce");
    await share.getByLabel("Why it is worth hearing").fill("The low end sits right.");
    await share.getByLabel("Credits").fill("Prod. Tolu");
    await share.getByRole("button", { name: "Send it to the desk" }).click();
    await page.getByText("Received. It waits with the desk.").waitFor();

    await page.goto(`${BASE}/portfolio`);
    await page.getByText("Nothing on this shelf yet.").waitFor();

    await page.evaluate(() => window.__harness.signInAdmin());
    await page.goto(`${BASE}/desk`);
    await page.getByRole("heading", { name: "Test bounce" }).waitFor();
    await page.getByRole("button", { name: "Put it on the shelf" }).click();
    await page.getByRole("heading", { name: "Test bounce" }).waitFor({ state: "detached" });

    await page.goto(`${BASE}/portfolio`);
    const card = page.locator(".member-card");
    await card.getByText("Shared by Tolu Test").waitFor();
    assert.equal(await card.getByRole("link", { name: "Listen" }).getAttribute("href"), "https://soundcloud.com/example/test");
    assert.equal(await page.getByText("tolu@example.test").count(), 0, "no email on the public shelf");
    await done(page);
  });

  test("a link that is not http is refused", async () => {
    const page = await visit("/join");
    const share = form(page, "Share a track");
    for (const [label, value] of [["Name", "A"], ["Email", "a@example.test"], ["What it is", "x"], ["Why it is worth hearing", "y"], ["Credits", "z"]]) {
      await share.getByLabel(label).fill(value);
    }
    await share.getByLabel("Link").evaluate((el) => el.setAttribute("type", "text"));
    await share.getByLabel("Link").fill("javascript:alert(1)");
    await share.getByRole("button", { name: "Send it to the desk" }).click();
    await share.getByRole("alert").waitFor();
    assert.equal((await db(page)).track_shares.length, 0);
    await done(page);
  });
});

describe("Member articles", () => {
  async function sendPiece(page, title) {
    await page.goto(`${BASE}/articles`);
    const piece = form(page, "Send a piece");
    await piece.getByLabel("Name").fill("Kemi Test");
    await piece.getByLabel("Email").fill("kemi@example.test");
    await piece.getByLabel("Title").fill(title);
    await piece.getByLabel("Category").selectOption("Mastering");
    await piece.getByLabel("One line").fill("A test line.");
    await piece.getByLabel("The piece").fill("First paragraph.\n\n## A heading\n\n- one\n- two");
    await piece.getByRole("button", { name: "Send to the desk" }).click();
    await page.getByText("Received. It waits with the desk.").waitFor();
  }

  test("a sent piece is published from the desk with the sender's name", async () => {
    const page = await visit("/articles");
    await sendPiece(page, "Test piece on loudness");
    await page.evaluate(() => window.__harness.signInAdmin());
    await page.goto(`${BASE}/desk`);
    await page.getByRole("heading", { name: "Test piece on loudness" }).waitFor();
    await page.getByRole("button", { name: "Put it on Articles" }).click();
    await page.getByRole("heading", { name: "Test piece on loudness" }).waitFor({ state: "detached" });
    await page.goto(`${BASE}/articles/test-piece-on-loudness`);
    await page.getByRole("heading", { level: 1, name: "Test piece on loudness" }).waitFor();
    await page.getByText("Sent by Kemi Test.").waitFor();
    await page.getByRole("heading", { level: 2, name: "A heading" }).waitFor();
    await done(page);
  });

  test("a piece titled like an existing article does not replace it", async () => {
    const page = await visit("/articles");
    await sendPiece(page, "How the desk is set");
    await page.evaluate(() => window.__harness.signInAdmin());
    await page.goto(`${BASE}/desk`);
    const queue = page.locator("section").filter({ has: page.getByRole("heading", { name: "Waiting from members" }) });
    await queue.getByRole("button", { name: "Put it on Articles" }).click();
    await queue.getByText("Nothing waiting.").waitFor();
    await page.goto(`${BASE}/articles/how-the-desk-is-set`);
    await page.getByText("Monitors at ear height").first().waitFor();
    assert.equal(await page.getByText("Sent by Kemi Test.").count(), 0, "the original article is untouched");
    await page.goto(`${BASE}/articles/how-the-desk-is-set-2`);
    await page.getByText("Sent by Kemi Test.").waitFor();
    await done(page);
  });

  test("the desk can read a piece in full and decline it", async () => {
    const page = await visit("/desk", { as: "admin", seed: true });
    const queue = page.locator("section").filter({ has: page.getByRole("heading", { name: "Waiting from members" }) });
    await queue.getByRole("button", { name: /Read it/ }).click();
    await queue.getByText("Peaks under -6").waitFor();
    await queue.getByRole("button", { name: "Decline" }).click();
    await queue.getByText("Nothing waiting.").waitFor();
    const pieces = (await db(page)).member_articles;
    assert.equal(pieces[0].status, "declined");
    await done(page);
  });
});

describe("Comment threads", () => {
  test("a note posts with its time, keeps the name, and an admin takes it down", async () => {
    const page = await visit("/sessions");
    await page.getByText("No notes yet. Say what you heard.").waitFor();
    await page.getByLabel("Name", { exact: true }).fill("Ifeanyi Test");
    await page.getByLabel("Note", { exact: true }).fill("The vocal sits forward of the snare.");
    await page.getByRole("button", { name: "Leave a note" }).click();
    const item = page.locator("ol li").filter({ hasText: "The vocal sits forward of the snare." });
    await item.waitFor();
    assert.match(await item.locator("time").innerText(), /\d{2}:\d{2}/, "the note shows when it was left");
    assert.equal(await page.getByLabel("Name").inputValue(), "Ifeanyi Test");
    assert.equal(await page.getByLabel("Note", { exact: true }).inputValue(), "");
    assert.equal(await page.getByRole("button", { name: /Take this note down/ }).count(), 0, "visitors cannot moderate");

    await page.reload();
    // Filled after hydration (the server cannot know it), so wait for it.
    await page.waitForFunction(() => document.querySelector('form input[name="name"]')?.value === "Ifeanyi Test");

    await page.evaluate(() => window.__harness.signInAdmin());
    await page.reload();
    await page.getByRole("button", { name: /Take this note down/ }).click();
    await page.getByRole("button", { name: /Yes, take it down/ }).click();
    await page.getByText("No notes yet. Say what you heard.").waitFor();
    await page.reload();
    await page.getByText("No notes yet. Say what you heard.").waitFor();
    await done(page);
  });

  test("a failed load says so, an empty note is refused", async () => {
    const page = await visit("/sessions");
    await page.evaluate(() => localStorage.setItem("harness-db-down", "1"));
    await page.reload();
    await page.getByText("The notes did not load.").waitFor();
    await page.evaluate(() => localStorage.removeItem("harness-db-down"));
    await page.reload();
    await page.getByLabel("Name").fill("A");
    await page.getByLabel("Note", { exact: true }).fill("   ");
    await page.getByLabel("Note", { exact: true }).evaluate((el) => el.removeAttribute("required"));
    await page.getByRole("button", { name: "Leave a note" }).click();
    await page.getByRole("alert").waitFor();
    await done(page);
  });

  test("each record has its own thread", async () => {
    const page = await visit("/portfolio?release=omo-to-sexy", { seed: true });
    await page.getByText("The first file on the playlist.").waitFor();
    await page.getByRole("button", { name: /^03\. Prada Yourself/ }).click();
    await page.getByText("No notes yet. Say what you heard.").waitFor();
    assert.match(page.url(), /release=prada-yourself/);
    await done(page);
  });
});

describe("Desk", () => {
  test("closed to visitors and to signed-in non-admins", async () => {
    let page = await visit("/desk");
    await page.getByRole("heading", { name: "The desk is closed." }).waitFor();
    await done(page);
    page = await visit("/desk", { as: "member" });
    await page.getByRole("heading", { name: "The desk is closed." }).waitFor();
    await page.getByText("listener@dolphnradio.test").first().waitFor();
    await done(page);
  });

  test("an admin writes, saves, takes down and restores a piece", async () => {
    const page = await visit("/desk", { as: "admin" });
    await page.getByLabel("Title").fill("Desk test piece");
    await page.getByLabel("Category").selectOption("Production");
    await page.getByLabel("Description").fill("A line for the list.");
    const body = page.getByLabel("Piece");
    await body.fill("Bold me");
    await body.evaluate((el) => el.setSelectionRange(0, 7));
    await page.getByRole("button", { name: "Bold" }).click();
    assert.equal(await body.inputValue(), "**Bold me**");
    await page.getByRole("article", { name: "Preview" }).locator("strong", { hasText: "Bold me" }).waitFor();
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Saved. It is on Articles.").waitFor();
    assert.match(page.url(), /piece=desk-test-piece/);

    await page.goto(`${BASE}/articles`);
    await page.getByRole("link", { name: /Desk test piece/ }).waitFor();

    await page.goto(`${BASE}/desk?piece=desk-test-piece`);
    await page.getByRole("button", { name: "Take off the site" }).click();
    await page.getByRole("button", { name: "Remove it" }).click();
    await page.getByText("Taken off the site.").waitFor();
    await page.goto(`${BASE}/articles/desk-test-piece`);
    await page.getByRole("heading", { name: "Not on the desk." }).waitFor();

    await page.goto(`${BASE}/desk?piece=how-the-desk-is-set`);
    await page.getByRole("button", { name: "Take off the site" }).click();
    await page.getByRole("button", { name: "Remove it" }).click();
    await page.getByText("Taken off the site.").waitFor();
    await page.goto(`${BASE}/desk?piece=how-the-desk-is-set`);
    await page.getByRole("button", { name: "Put back on Articles" }).click();
    await page.getByText("Back on Articles.").waitFor();
    await page.goto(`${BASE}/articles/how-the-desk-is-set`);
    await page.getByRole("heading", { level: 1, name: "How the desk is set" }).waitFor();
    assert.deepEqual(page.errors, []);
    await done(page);
  });

  test("the editor refuses an empty piece and warns before losing edits", async () => {
    const page = await visit("/desk", { as: "admin" });
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Give the piece a title.").waitFor();
    await page.getByLabel("Title").fill("Half written");
    await page.getByText("Unsaved changes").waitFor();
    await done(page);
  });

  test("member list copies every email", async () => {
    const page = await visit("/desk", { as: "admin", seed: true });
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
    await page.getByRole("button", { name: "Copy all emails" }).click();
    await page.getByRole("button", { name: "Copied" }).waitFor();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(text.split(", ").length, 3);
    await done(page);
  });
});

describe("Audio players", () => {
  const pressed = (locator) => locator.getAttribute("aria-pressed");

  test("the on-air ident plays, counts, ends and resets; the disc drives it", async () => {
    const page = await visit("/");
    const key = page.getByRole("button", { name: "Play the on-air ident" }).first();
    await key.click();
    await page.getByRole("button", { name: "Pause the on-air ident" }).first().waitFor();
    await page.waitForFunction(() => document.querySelector('audio[src="/audio/ident.wav"]').currentTime > 0.3);
    await page.getByRole("button", { name: "Play the on-air ident" }).first().waitFor({ timeout: 5000 });
    const clock = await page.locator('section[aria-label="On air"] p.font-mono').innerText();
    assert.match(clock.replace(/\s+/g, " "), /0:00\.0 \/ (of )?0:01\.7/);
    const disc = page.locator(".disc-hit");
    await disc.click();
    await page.waitForFunction(() => document.querySelector(".disc-scene")?.classList.contains("is-on"));
    assert.equal(await pressed(disc), "true");
    await disc.click();
    await page.waitForFunction(() => !document.querySelector(".disc-scene")?.classList.contains("is-on"));
    await done(page);
  });

  test("A/B keeps the position across the switch and shows time", async () => {
    const page = await visit("/sessions");
    const group = page.getByRole("group", { name: /compare dry and room/ });
    await group.getByRole("button", { name: /^Play/ }).click();
    await group.getByRole("button", { name: /^Pause/ }).waitFor();
    await page.waitForTimeout(500);
    await group.getByRole("button", { name: "Room" }).click();
    assert.equal(await pressed(group.getByRole("button", { name: "Room" })), "true");
    await group.getByRole("button", { name: /^Pause/ }).waitFor();
    const t = await page.evaluate(() => document.querySelectorAll("audio")[1].currentTime);
    assert.ok(t > 0.3, `room picked up where dry was (${t})`);
    await group.getByRole("button", { name: /^Play/ }).waitFor({ timeout: 5000 });
    assert.match(await group.locator('[data-clock="total"]').innerText(), /^0:01\.\d$/);
    assert.equal(await group.locator('[data-clock="elapsed"]').innerText(), "0:00.0", "back to the top after the end");
    await done(page);
  });

  test("one player at a time, and a blocked play does not stick on Pause", async () => {
    const page = await visit("/downloads");
    await page.getByRole("button", { name: "Play On-air ident" }).click();
    await page.getByRole("button", { name: "Pause On-air ident" }).waitFor();
    const group = page.getByRole("group", { name: /compare dry and room/ });
    await group.getByRole("button", { name: /^Play/ }).click();
    await page.getByRole("button", { name: "Play On-air ident" }).waitFor();
    await done(page);

    const blocked = await visit("/downloads");
    await blocked.evaluate(() => {
      HTMLMediaElement.prototype.play = function () {
        return Promise.reject(new DOMException("blocked", "NotAllowedError"));
      };
    });
    const g = blocked.getByRole("group", { name: /compare dry and room/ });
    await g.getByRole("button", { name: /^Play/ }).click();
    await blocked.waitForTimeout(300);
    await g.getByRole("button", { name: /^Play/ }).waitFor();
    await blocked.getByRole("button", { name: "Play On-air ident" }).click();
    await blocked.waitForTimeout(300);
    await blocked.getByRole("button", { name: "Play On-air ident" }).waitFor();
    await done(blocked);
  });

  test("the click file plays from Files", async () => {
    const page = await visit("/downloads?file=click");
    await page.getByRole("heading", { name: "Desk click, 88" }).waitFor();
    await page.getByRole("button", { name: "Play Desk click, 88" }).click();
    await page.waitForFunction(() => document.querySelector('audio[src="/audio/click-88.wav"]').currentTime > 0.2);
    await done(page);
  });
});

describe("Selections, search and addresses", () => {
  test("portfolio follows ?release and the year filter keeps a visible record", async () => {
    const page = await visit("/portfolio?release=race");
    await page.getByRole("heading", { level: 2, name: "Race" }).waitFor();
    const chips = await page.getByRole("group", { name: "Filter the shelf" }).getByRole("button").allInnerTexts();
    assert.deepEqual(chips.map((c) => c.trim().toLowerCase()), ["all", "2023", "2020", "2019", "undated"]);
    await page.getByRole("button", { name: "2023" }).click();
    await page.getByRole("heading", { level: 2, name: "Attends" }).waitFor();
    assert.match(page.url(), /release=attends/);
    await done(page);
  });

  test("files follow ?file, and the download names the file", async () => {
    const page = await visit("/downloads?file=mark");
    await page.getByRole("heading", { name: "Club mark" }).waitFor();
    assert.equal(await page.getByRole("link", { name: /Download dolphn-mark.svg/ }).getAttribute("download"), "dolphn-mark.svg");
    await done(page);
  });

  test("article search and category filters", async () => {
    const page = await visit("/articles");
    await page.getByLabel("Search the articles").fill("headphones");
    await page.getByRole("link", { name: /How the desk is set/ }).waitFor();
    await page.getByLabel("Search the articles").fill("zzzz-nothing");
    await page.getByText(/Nothing on the shelf mentions/).waitFor();
    await page.getByLabel("Search the articles").fill("");
    await page.getByRole("button", { name: "Mastering" }).click();
    const spines = await page.locator(".shelf .spine").count();
    assert.ok(spines >= 1);
    await done(page);
  });

  test("old journal links redirect, unknown pages get the club's 404", async () => {
    const page = await visit("/journal/how-the-desk-is-set");
    await page.getByRole("heading", { level: 1, name: "How the desk is set" }).waitFor();
    assert.match(page.url(), /\/articles\/how-the-desk-is-set$/);
    await page.goto(`${BASE}/no-such-page`);
    await page.getByRole("heading", { name: "Not on the shelf." }).waitFor();
    await page.getByRole("link", { name: "Back to the club" }).waitFor();
    await done(page);
  });

  test("every page has its own title, description and canonical link", async () => {
    const page = await visit("/");
    const seen = new Set();
    for (const path of ["/", "/portfolio", "/articles", "/articles/how-the-desk-is-set", "/sessions", "/downloads", "/join", "/rules"]) {
      await page.goto(`${BASE}${path}`);
      await page.waitForFunction(() => document.querySelector('link[rel="canonical"]'));
      const head = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content,
        canonical: document.querySelector('link[rel="canonical"]')?.href,
      }));
      assert.ok(head.description, `${path} has a description`);
      assert.equal(head.canonical, `https://dolphnradio.club${path === "/" ? "/" : path}`);
      assert.ok(!seen.has(head.title), `${path} title is its own`);
      seen.add(head.title);
    }
    await page.goto(`${BASE}/desk`);
    await page.waitForFunction(() => document.title.startsWith("Desk"));
    assert.equal(await page.evaluate(() => document.querySelector('meta[name="robots"]')?.content), "noindex");
    await done(page);
  });
});

describe("Layout", () => {
  for (const path of ["/", "/portfolio", "/articles", "/articles/how-the-desk-is-set", "/sessions", "/downloads", "/join", "/rules", "/desk"]) {
    test(`mobile ${path}: no sideways scroll, a short header, every nav link reachable`, async () => {
      const page = await visit(path, { mobile: true, as: path === "/desk" ? "admin" : null, seed: true });
      await page.waitForLoadState("networkidle");
      const { overflow, header } = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        header: document.querySelector("header").getBoundingClientRect().height,
      }));
      assert.ok(overflow <= 0, `page is ${overflow}px wider than the screen`);
      assert.ok(header <= 110, `header takes ${header}px of the screen`);
      for (const name of ["Club", "Portfolio", "Articles", "Session", "Files"]) {
        const link = page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name, exact: true });
        assert.equal(await link.count(), 1, `${name} in the nav`);
      }
      await page.getByRole("link", { name: "Join", exact: true }).first().isVisible();
      assert.deepEqual(page.errors, []);
      await done(page);
    });
  }

  test("the selected spine is marked even with reduced motion", async () => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto(`${BASE}/portfolio?release=race`);
    const spine = page.getByRole("button", { name: /^05\. Race/ });
    await spine.waitFor();
    const look = (el) => {
      const s = getComputedStyle(el);
      return [s.outlineStyle, s.outlineColor, s.transform, s.boxShadow, s.backgroundColor, s.borderTop].join("|");
    };
    const selected = await spine.evaluate(look);
    const other = await page.getByRole("button", { name: /^04\. Omo To Sexy/ }).evaluate(look);
    const otherTone = await page.getByRole("button", { name: /^02\. Social Misconduct/ }).evaluate(look);
    assert.notEqual(selected, other.replace(/rgb\(239, 234, 224\)/, ""), "selected differs from a resting spine");
    assert.ok(selected !== other && selected !== otherTone && !selected.startsWith("none|"), "selected spine carries a visible mark");
    await context.close();
  });
});

describe("Second pass", () => {
  test("a double-sent note posts once", async () => {
    const page = await visit("/sessions");
    await page.getByLabel("Name", { exact: true }).fill("Twice");
    await page.getByLabel("Note", { exact: true }).fill("Same words.");
    await page.evaluate(() => {
      const form = document.querySelector("form");
      form.requestSubmit();
    });
    await page.getByText("Same words.").waitFor();
    await page.getByLabel("Note", { exact: true }).fill("Same words.");
    await page.getByRole("button", { name: "Leave a note" }).click();
    await page.waitForTimeout(400);
    assert.equal((await db(page)).club_notes.length, 1);
    await done(page);
  });

  test("switching pieces with unsaved writing asks first", async () => {
    const page = await visit("/desk", { as: "admin" });
    await page.getByLabel("Title").fill("Not saved yet");
    let asked = "";
    page.once("dialog", (dialog) => {
      asked = dialog.message();
      void dialog.dismiss();
    });
    await page.getByRole("button", { name: /How the desk is set/ }).click();
    assert.match(asked, /not saved/);
    assert.equal(await page.getByLabel("Title").inputValue(), "Not saved yet", "stayed on the draft");
    page.once("dialog", (dialog) => void dialog.accept());
    await page.getByRole("button", { name: /How the desk is set/ }).click();
    await page.waitForFunction(() => location.search.includes("piece=how-the-desk-is-set"));
    assert.equal(await page.getByLabel("Title").inputValue(), "How the desk is set");
    await done(page);
  });
});

test("a 320px phone, signed in as admin: brand and actions share the top line without touching", async () => {
  const context = await browser.newContext({ viewport: { width: 320, height: 640 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/rules`);
  await page.evaluate(() => window.__harness.signInAdmin());
  await page.goto(`${BASE}/articles`);
  await page.getByRole("link", { name: "Desk", exact: true }).waitFor();
  const gap = await page.evaluate(() => {
    const brand = document.querySelector(".site-brand").getBoundingClientRect();
    const tools = document.querySelector(".site-tools").getBoundingClientRect();
    const firstTool = document.querySelector(".site-tools").firstElementChild;
    const visible = [...document.querySelector(".site-tools").children].find((el) => el.getBoundingClientRect().width > 0) ?? firstTool;
    return { gap: visible.getBoundingClientRect().left - brand.right, top: tools.top - brand.top, over: document.documentElement.scrollWidth - innerWidth };
  });
  assert.ok(gap.gap >= 4, `brand and actions overlap (${gap.gap}px)`);
  assert.equal(gap.over, 0);
  await context.close();
});
