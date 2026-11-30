# Dolphn Radio Club: second refinement pass (30 Nov 2026)

Same design. This pass fixes bugs the first one missed, tightens the phone layout, and adds a browser test for every flow.

## Bugs fixed

- **Note times never showed.** Postgres prints times as `2026-11-30 05:43:12+00`, and browsers can't read the bare `+00`. The new `src/lib/time.ts` reads them, so notes show "30 Nov, 06:43 WAT".
- **A member piece could overwrite an article.** Publishing a piece titled like a markdown article (say "How the desk is set") took over that article's address and replaced it. Publishing now checks every address in use, so the piece becomes `how-the-desk-is-set-2`.
- **Anyone could rename a member.** Joining with someone else's email overwrote their name and note. A repeat sign-up now changes nothing and gives the same answer.
- **The desk's "Saved" message vanished** as soon as it appeared. It now stays, and removing or restoring a piece also says what happened.
- **"Take off the site" stayed armed** with no way back. There is now a "Keep it" button.
- The desk's body box had no label, so screen readers announced it as a nameless field.
- The desk dated new pieces by UTC, so anything written after midnight in Lagos got yesterday's date. It now uses the Lagos day, and the member list shows Lagos dates.
- The A/B player crashed while its audio loaded. It could also stick on "Pause" when media keys or another player stopped it, and two A/B players on one page didn't pause each other.
- Signed-in non-admins saw "Sign in" in the header with no way to sign out, and the desk didn't say why it was closed.
- The home page's "What's new" session line named a hard-coded record instead of the session's own.
- Sign-out failures went unhandled.

## Better

- **Phone header.** Three wrapped rows (195px) became two (95px): brand and Join on top, sections on one line underneath that scrolls sideways and keeps the current section in view. One row from 1024px up. Checked from 320px wide.
- **Desk:** you can read a member's piece in full before publishing it, decline it, see when each track was shared and by which email, and get an "Unsaved changes" flag. The desk asks before you switch pieces or close the tab with unsaved writing. There is also a "View on Articles" link.
- **Threads:** the name you sign with is remembered on your device, taking a note down asks you to confirm, a double-sent note posts once, and the thread lines up under the player on Portfolio and Session.
- **A/B player:** a clock (0:00.0 / 0:01.7) showing the length of whichever take is playing.
- **Shelves:** spines stand together from the left instead of being spread across the board. The selected record carries an ink band, plus an outline when reduced motion is on (before, it had no visible mark at all). Long titles wrap instead of being clipped.
- **Portfolio:** year chips run newest first, with Undated last.
- **404:** unknown addresses get a club page ("Not on the shelf.") with a way back.
- Every form field now has the same length limit as the server, and success messages are announced to screen readers.

## Database

No new migration. `member_articles.status` now also takes `declined`.

## Tests

- `npm test` adds `src/lib/time.test.ts`. The 13 script tests that fail are Grok template checks ("the template ships auth off", "no app migrations", platform share-card injection). They failed the same way before this pass and don't test the site.
- New: `tests/e2e/club.test.mjs`, 38 browser tests covering the forms (including the bot trap and bad input), the shared-track and member-piece queues, threads and moderation, the desk with a test admin, the audio players, shareable addresses, search, SEO tags, the 404, and the phone layout of every page.
- New: `tools/offline-preview/`, which runs the real pages with an in-memory database and a test admin so the browser tests and screenshots work without real sign-in. See its README. `npm run test:e2e` runs the browser tests against it.

---

# Dolphn Radio Club: refinement pass (30 Nov 2026)

The design is the same; this pass fixes bugs, closes a security hole and finishes the October review.

## Before you deploy

1. **Set the admin list.** Add your email to `VITE_ADMIN_EMAILS` (build) or `ADMIN_EMAILS` (server), comma-separated for more than one. With the list empty, nobody can open the desk.
2. **Fill in the club contacts** in `src/lib/site.ts`: `email` and `community` (WhatsApp or Discord link). Blank values stay hidden.
3. **Check the file licences** in `src/lib/content.ts` (`licence` on each download).
4. **Connect dolphnradio.club** in your hosting settings. Pages now name it as their canonical address, but share cards follow whichever domain serves the page.
5. Run `npm install`, then `npm run dev`. The new migration `migrations/0005_moderation.sql` applies itself.

## Security

- Desk server functions (member emails, publishing, editing, removing articles) only checked that someone was signed in. They now require an admin email (`src/lib/auth/admin-middleware.ts`).
- An empty admin list used to make every signed-in visitor an admin. It now means nobody is.
- Public forms carry a hidden trap field that quietly drops bot submissions.

## New on the site

- **Shared tracks reach the desk.** Pending shares wait on `/desk` with Accept and Decline buttons. Accepted ones appear on a "Shared by members" shelf on Portfolio, styled apart from the desk's own work.
- **Member list** on the desk, with "Copy all emails".
- **Note moderation.** Admins can take a note down from any thread.
- **Article search** on `/articles`.
- **Shareable selections.** `/portfolio?release=…` and `/downloads?file=…` follow what you pick, and the year filter selects a record that is actually visible.
- **Files** show type, size, length, version and licence, with a clear download button.
- **Header Join button**, a Session link in the nav, and a footer with house rules, the session, X, and the email and community links when set.
- **SEO.** Every page has a title, description and canonical link to dolphnradio.club. Structured data covers the organisation, each article, and the portfolio records.

## Fixes

- The A/B player buttons on paper sheets were white on white. Sheets now flip the colour tokens.
- The on-air ident timer read "0:00 / 0:01"; short clips now show tenths (0:00.0 / 0:01.7).
- Players no longer stick on "Pause" when the browser blocks playback.
- Threads show a loading state, an error if notes fail to load, note times in WAT, and keep your name after posting.
- Form errors are announced to screen readers; inputs carry the same length limits as the server.
- The desk page is marked noindex.

## Tests

- New: `src/lib/auth/admin.test.ts` (included in `npm test`).
- The existing script and auth tests give the same results as before this pass.
