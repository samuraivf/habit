import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import tokens from '../design/tokens.json';
import { createFakeBackend } from '../support/fake-backend';
import { goToSection } from '../support/locators';
import { renderApp } from '../support/render-app';

const themes = [
  { theme: 'light', label: 'Light' },
  { theme: 'dark', label: 'Dark' },
] as const;

const typeClasses = [
  ['display', 'ty-display'],
  ['title', 'ty-title'],
  ['h3', 'ty-h3'],
  ['body', 'ty-body'],
  ['sm', 'ty-sm'],
  ['xs', 'ty-xs'],
  ['label', 'ty-label'],
] as const;

const radiusClasses = {
  '--r-sm': 'rounded-sm',
  '--r-md': 'rounded-md',
  '--r-lg': 'rounded-lg',
  '--r-xl': 'rounded-xl',
} as const;

function resolvedColor(scope: Element, value: string): string {
  const probe = document.createElement('span');

  probe.style.color = value;
  scope.append(probe);

  const { color } = getComputedStyle(probe);

  probe.remove();

  return color;
}

function tokenColors(scope: Element, names: string[]) {
  return Object.fromEntries(names.map((name) => [name, resolvedColor(scope, `var(${name})`)]));
}

function designColors(scope: Element, values: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(values).map(([name, value]) => [name, resolvedColor(scope, value)]),
  );
}

async function chooseTheme(theme: 'light' | 'dark', label: string) {
  await goToSection('Settings');
  await page.getByRole('radio', { name: label }).click();
  await expect
    .poll(() => document.documentElement.classList.contains('dark'))
    .toBe(theme === 'dark');
}

describe('design tokens', () => {
  it.each(themes)("uses the design's $theme colors", async ({ theme, label }) => {
    await renderApp(createFakeBackend());
    await chooseTheme(theme, label);

    const root = document.documentElement;
    const expected = tokens.themes[theme];

    expect(tokenColors(root, Object.keys(expected))).toStrictEqual(designColors(root, expected));
    expect(getComputedStyle(document.body).backgroundColor).toBe(
      resolvedColor(root, expected['--background']),
    );
  });

  it.each(themes)("uses the design's $theme board colors", async ({ theme, label }) => {
    await renderApp(createFakeBackend());
    await chooseTheme(theme, label);

    const board = document.createElement('div');

    document.body.append(board);

    const shown = Object.fromEntries(
      Object.entries(tokens.boardColors[theme]).map(([color, values]) => {
        board.dataset.boardColor = color;

        return [color, tokenColors(board, Object.keys(values))];
      }),
    );

    const wanted = Object.fromEntries(
      Object.entries(tokens.boardColors[theme]).map(([color, values]) => [
        color,
        designColors(board, values),
      ]),
    );

    board.remove();

    expect(shown).toStrictEqual(wanted);
  });

  it("uses the design's type scale, radii and font", async () => {
    await renderApp(createFakeBackend());

    const sample = document.createElement('div');

    document.body.append(sample);

    const type = Object.fromEntries(
      typeClasses.map(([name, className]) => {
        sample.className = className;

        const style = getComputedStyle(sample);
        const wanted = tokens.typography[name];

        return [
          name,
          Object.fromEntries(Object.keys(wanted).map((key) => [key, style.getPropertyValue(key)])),
        ];
      }),
    );

    const radii = Object.fromEntries(
      Object.entries(radiusClasses).map(([name, className]) => {
        sample.className = className;

        return [name, getComputedStyle(sample).borderTopLeftRadius];
      }),
    );

    sample.remove();

    expect(type).toStrictEqual(tokens.typography);
    expect(radii).toStrictEqual(tokens.radii);

    await document.fonts.ready;

    expect(getComputedStyle(document.body).fontFamily).toMatch(/^"?Geist/u);
    expect(document.fonts.check('15px "Geist Variable"')).toBe(true);
  });
});

function hasFocusRing(element: Element): boolean {
  return [element, ...element.querySelectorAll('*')].some(
    (candidate) => getComputedStyle(candidate).outlineStyle === 'solid',
  );
}

async function tabStopsWithoutRing(seen: ReadonlySet<Element> = new Set()): Promise<string[]> {
  await userEvent.tab();

  const focused = document.activeElement;

  if (focused === null || focused === document.body || seen.has(focused) || seen.size >= 80) {
    return [];
  }

  const missing = hasFocusRing(focused)
    ? []
    : [focused.getAttribute('aria-label') ?? focused.textContent.trim()];
  const rest = await tabStopsWithoutRing(new Set([...seen, focused]));

  return [...missing, ...rest];
}

describe('focus rings', () => {
  it('shows a focus ring for the keyboard and none after a pointer click', async () => {
    await renderApp(createFakeBackend());

    await goToSection('Settings');

    const dark = page.getByRole('radio', { name: 'Dark' });

    await dark.click();

    const clicked = dark.element();

    expect(document.activeElement).toBe(clicked);

    const focus = resolvedColor(clicked, 'var(--focus)');

    expect(getComputedStyle(clicked).outlineStyle).toBe('none');

    await userEvent.tab({ shift: true });
    await userEvent.tab();

    expect(document.activeElement).toBe(clicked);
    expect(getComputedStyle(clicked).outlineStyle).toBe('solid');
    expect(getComputedStyle(clicked).outlineColor).toBe(focus);
  });

  it.each(['Activities', 'Settings'] as const)(
    'shows a focus ring on every keyboard stop in %s',
    async (section) => {
      const backend = createFakeBackend();

      backend.addBoard();
      await renderApp(backend);
      await goToSection(section);

      await expect(tabStopsWithoutRing()).resolves.toStrictEqual([]);
    },
  );

  it('shows a focus ring on every keyboard stop in the board form', async () => {
    await renderApp(createFakeBackend());

    await page.getByRole('button', { name: 'New activity board' }).click();

    await expect(tabStopsWithoutRing()).resolves.toStrictEqual([]);
  });
});

describe('section switches', () => {
  it('show loaded sections again without a loading state', async () => {
    const backend = createFakeBackend();

    backend.addBoard();

    await renderApp(backend);
    await expect.element(page.getByRole('article', { name: 'Study' })).toBeVisible();
    await goToSection('Archive');
    await goToSection('Settings');

    const busy: string[] = [];
    const observer = new MutationObserver(() => {
      busy.push(
        ...Array.from(
          document.querySelectorAll('[aria-busy="true"]'),
          (element) => element.outerHTML,
        ),
      );
    });

    observer.observe(document.body, { subtree: true, childList: true, attributes: true });

    await goToSection('Activities');
    await expect.element(page.getByRole('article', { name: 'Study' })).toBeVisible();
    await goToSection('Archive');
    await goToSection('Activities');
    await expect.element(page.getByRole('article', { name: 'Study' })).toBeVisible();

    observer.disconnect();

    expect(busy).toStrictEqual([]);
  });
});

describe('landmarks', () => {
  it.each(['Activities', 'Archive', 'Settings'] as const)(
    'gives the %s section one main landmark',
    async (section) => {
      await renderApp(createFakeBackend());
      await goToSection(section);

      await expect.element(page.getByRole('heading', { level: 1, name: section })).toBeVisible();
      expect(page.getByRole('main').all()).toHaveLength(1);
    },
  );
});
