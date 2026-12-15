const { test, expect } = require('@playwright/test');

const READY = () => document.body.classList.contains('docs-ready');

test.describe('Code guide', () => {
  test('loads with 19 chapters, search, navigation and reference content', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));

    await page.goto('/code-guide.html');
    await expect(page).toHaveTitle('Start here · WebForge Studio guide');
    await page.waitForFunction(READY, null, { timeout: 15000 });
    await expect(page.locator('#docArticle .doc-chapter:visible h1')).toHaveText('Read code. Write code. See it work.');
    await expect(page.locator('#docArticle .doc-chapter')).toHaveCount(19);
    await expect(page.locator('[data-chapter-link]')).toHaveCount(19);
    await expect(page.locator('[data-section-link]')).toHaveCount(121);
    await expect(page.locator('#docArticle .doc-chapter:visible')).toHaveCount(1);
    await expect(page.locator('#docArticle .doc-chapter:visible')).toHaveAttribute('data-chapter', 'start');
    await expect(page.locator('#docArticle .doc-chapter:visible [data-reading-time]')).not.toBeEmpty();
    await expect(page.locator('#pagerNext b')).toContainText('How the web works');

    // Chapters with code samples for each language.
    expect(await page.locator('pre code').count()).toBeGreaterThan(80);
    await expect(page.locator('#web-basics')).toContainText('Three languages, three jobs');
    await expect(page.locator('#html-forms')).toContainText('Built-in validation');
    await expect(page.locator('#css-layout')).toContainText('grid-template-areas');
    await expect(page.locator('#js-core')).toContainText('Arrays and objects');
    await expect(page.locator('#js-dom')).toContainText('Event delegation');
    await expect(page.locator('#js-patterns')).toContainText('Tabs and accordions');
    await expect(page.locator('#reference')).toContainText('Code builder shortcuts');
    await expect(page.locator('#accessibility')).toContainText('WCAG');

    // Search finds sections across chapters and links to them.
    await page.locator('#docSearch').fill('flexbox');
    await expect(page.locator('#searchResults')).toBeVisible();
    await expect(page.locator('#searchList a[href="#flexbox"]')).toBeVisible();
    const count = await page.locator('#searchList a').count();
    expect(count).toBeGreaterThan(2);
    await page.locator('#searchList a[href="#flexbox"]').click();
    await expect(page.locator('#searchResults')).toBeHidden();
    await expect(page.locator('#docArticle .doc-chapter:visible')).toHaveAttribute('data-chapter', 'css-layout');
    expect(errors).toEqual([]);
  });

  test('routes to chapters and sections with the shared guide behaviour', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/code-guide.html');

    await page.goto('/code-guide.html#css-core');
    await page.waitForFunction(READY, null, { timeout: 15000 });
    await expect(page.locator('#docArticle .doc-chapter:visible')).toHaveAttribute('data-chapter', 'css-core');
    await expect(page.locator('#crumbChapter')).toHaveText('CSS core');
    await expect(page.locator('#docArticle .doc-chapter:visible h1')).toHaveText('Rules that decide how everything looks.');
    await expect(page.locator('#pagerPrev b')).toContainText('HTML patterns');
    await expect(page.locator('#pagerNext b')).toContainText('The box model');
    await expect(page.locator('#pageToc a')).toContainText(['Rules, selectors and declarations', 'The cascade', 'Specificity']);

    // A chapter-level link highlights the chapter in the sidebar.
    await expect(page.locator('[data-chapter-link="css-core"]')).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('[data-chapter-group="css-core"]')).toHaveClass(/is-active/);

    // A section link opens the correct chapter and TOC item.
    await page.goto('/code-guide.html#tabs-accordion');
    await page.waitForFunction(READY, null, { timeout: 15000 });
    await expect(page.locator('#docArticle .doc-chapter:visible')).toHaveAttribute('data-chapter', 'js-patterns');
    await expect(page.locator('#tabs-accordion')).toBeVisible();
    await expect(page.locator('#js-patterns')).toContainText('role="tablist"');
    await expect(page.locator('#pageToc a[data-toc-for="tabs-accordion"]')).toHaveText('Tabs and accordions');
    await expect(page.locator('#pageToc a[data-toc-for="tabs-accordion"]')).toHaveAttribute('href', '#tabs-accordion');

    // The key chapter is linked from the studio and other guides.
    await page.goto('/guide.html');
    await expect(page.locator('a[href="code-guide"]').first()).toBeVisible();
    await page.goto('/code-guide.html');
    await expect(page.locator('a[href^="studio"][href*="mode=code"]').first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('every sidebar link points to a real heading', async ({ page }) => {
    await page.goto('/code-guide.html');
    const missing = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('[data-section-link]').forEach((link) => {
        if (!document.getElementById(link.dataset.sectionLink)) out.push(link.dataset.sectionLink);
      });
      document.querySelectorAll('[data-chapter-link]').forEach((link) => {
        const chapter = document.querySelector(`[data-chapter="${link.dataset.chapterLink}"]`);
        if (!chapter) out.push(link.dataset.chapterLink);
      });
      return out;
    });
    expect(missing).toEqual([]);
  });
});
