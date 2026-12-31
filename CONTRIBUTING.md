# Contributing to WebForge Studio

WebForge Studio is a static browser app with a Playwright test suite. The app has no build step. Thank you for helping to improve it.

## Scope

WebForge Studio is maintained by one person at XPDevs. The project is a manual website builder, not a hosted platform and not an AI website generator. Scope is kept tight so the app stays reliable and local first.

- Open an issue or start a discussion before you write a new feature, and wait for the maintainer to agree to it.
- Do not add new features without maintainer approval first. Small fixes with a clear cause and a test are welcome.
- Keep pull requests focused on one change. Do not mix a bug fix with a feature or a restyle.
- A feature freeze may apply to a release branch. The maintainer will say so on the pull request or issue.

## Requirements

- Node.js and npm. The pull request workflow uses Node.js 24.
- Playwright browsers for the engines you want to test: Chromium, Firefox and WebKit.

## Setup and tests

Run `npm install` once, then run `npm test` (or `npx playwright test`). Playwright starts the local test server for you and runs the tests one at a time.

- Run one engine: add `--project=chromium`, `--project=firefox` or `--project=webkit`.
- Run on another port: set `WF_TEST_PORT=3101` before running the tests.
- Install browsers on a new machine: `npx playwright install chromium firefox webkit`, or add `--with-deps` on Debian and Ubuntu.
- Run one file: `npx playwright test tests/content.spec.js --project=firefox`.

The suite covers the public pages and links, the guides, languages, editor, imports, exports, Studio tools and actions, the publishing studio, storage, backups and past bugs. For the full coverage list, test file details and the test server, see [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md#tests).

## Pull request checks

Every pull request runs the full Playwright suite in Chromium, Firefox and WebKit through `.github/workflows/pr-checks.yml`. The workflow runs on port 3100. If a job fails, it uploads the `test-results/` folder as a file you can download for 7 days.

Before you open a pull request:

1. Run the tests that cover your change in all three engines where you can.
2. State the exact checks you ran and their results in the pull request description.
3. Make sure a bug fix has a test that fails before the fix and passes after it.

## Translations

The studio interface supports 27 languages, including British English (the default), American English and both Korean locales. The full list is in [docs/FEATURES.md](docs/FEATURES.md#language-and-accessibility).

- **All 27 updates are required.** When you add or change an interface string in `js/studio-i18n.js`, update every one of the 27 dictionaries in the same pull request. Pull requests that add English text only will not be merged unless the maintainer agrees to relax this rule first.
- **Public site strings** are in `js/i18n/`, one file per language. English is the default in the page markup. Add new public page strings to every public dictionary too.
- **Keep English as written on the canvas.** Interface translation never changes the text a user writes on the canvas, in the code editor, in page names or in previews.
- **Right to left languages.** Arabic and Hebrew set the interface direction to right to left. Check any new layout in one of them.
- **Placeholders and counts.** Keep any placeholder or number in a translation, and check plural wording. The block count wording in French, Spanish and Vietnamese needed a fix in 3.13.0, so check counts in those three languages.
- **British English is the source language.** Use UK spelling in the English dictionaries: colour, centre, licence and so on.

## Guide, changelog and legal pages

- When a change affects what users can do, update the matching file in `docs/` and the builder guide or code guide where the steps changed.
- Add user facing changes to `CHANGELOG.md` and the public `changelog.html` page.
- Keep counts in the guide and docs in step with the app. The content tests check the block and action counts in the guide.
- The legal pages in `privacy.html` and `terms.html` must match what the app stores, sends and deletes. Do not add company details or legal claims that the maintainer has not confirmed.

## Writing style

- Use UK English and short, direct sentences. Write in the active voice.
- Do not use hyphens or em dashes in prose. Keep hyphens only in code, file names, URLs and technical terms that need them. Write drag and drop, right click, one click, self contained and local first without hyphens.
- Do not use emojis in documentation, commit messages or pull request text.
- Do not use marketing adjectives or claim behaviour the app does not have. Exact counts, constraints and limits are better than praise.
- Keep the product honest. State limits plainly and do not soften them.
- Do not put AI attribution in commits or pull request text.

## Licence

By contributing, you agree that your contributions are licensed under the [GNU General Public License, version 3](LICENSE.md), the same licence as the project.
