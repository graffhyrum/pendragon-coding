import { expect, test } from '@playwright/test';

const SELECTORS = ['h1', 'header p', 'nav a', 'footer a'];

async function minContrast(
	page: import('@playwright/test').Page,
): Promise<number> {
	return page.evaluate((selectors) => {
		const canvas = document.createElement('canvas');
		canvas.width = 1;
		canvas.height = 1;
		const ctx = canvas.getContext('2d')!;
		const toRgb = (color: string): number[] => {
			ctx.clearRect(0, 0, 1, 1);
			ctx.fillStyle = '#000';
			ctx.fillStyle = color;
			ctx.fillRect(0, 0, 1, 1);
			const data = ctx.getImageData(0, 0, 1, 1).data;
			return [data[0], data[1], data[2]];
		};
		const luminance = (rgb: number[]): number => {
			const [r, g, b] = rgb.map((v) => {
				const c = v / 255;
				return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
			});
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const backgroundOf = (el: Element): number[] => {
			let current: Element | null = el;
			while (current) {
				const color = getComputedStyle(current).backgroundColor;
				if (color && color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') {
					return toRgb(color);
				}
				current = current.parentElement;
			}
			return [255, 255, 255];
		};
		let worst = Infinity;
		for (const selector of selectors) {
			const el = document.querySelector(selector);
			if (!el) continue;
			const fg = luminance(toRgb(getComputedStyle(el).color));
			const bg = luminance(backgroundOf(el));
			const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
			worst = Math.min(worst, ratio);
		}
		return Math.round(worst * 100) / 100;
	}, SELECTORS);
}

async function cardBorder(page: import('@playwright/test').Page) {
	return page.evaluate(() => {
		const canvas = document.createElement('canvas');
		canvas.width = 1;
		canvas.height = 1;
		const ctx = canvas.getContext('2d')!;
		const toRgb = (color: string): number[] => {
			ctx.clearRect(0, 0, 1, 1);
			ctx.fillStyle = '#000';
			ctx.fillStyle = color;
			ctx.fillRect(0, 0, 1, 1);
			const data = ctx.getImageData(0, 0, 1, 1).data;
			return [data[0], data[1], data[2]];
		};
		const luminance = (rgb: number[]): number => {
			const [r, g, b] = rgb.map((v) => {
				const c = v / 255;
				return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
			});
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const card = document.querySelector('.card-chrome') as HTMLElement;
		const styles = getComputedStyle(card);
		const border = luminance(toRgb(styles.borderTopColor));
		const surface = luminance(toRgb(styles.backgroundColor));
		return {
			color: styles.borderTopColor,
			ratio:
				Math.round(
					((Math.max(border, surface) + 0.05) /
						(Math.min(border, surface) + 0.05)) *
						100,
				) / 100,
		};
	});
}

test('card borders toggle with the theme and keep 3:1 non-text contrast', async ({
	page,
}) => {
	await page.goto('/bookshelf/');
	await page.addStyleTag({
		content:
			'*,*::before,*::after{transition:none !important;animation:none !important}',
	});

	const ratios: Record<string, number> = {};
	const colors: Record<string, string> = {};
	for (const mode of ['light', 'dark'] as const) {
		await page.evaluate((m) => {
			localStorage.setItem('theme', m);
			localStorage.setItem('theme-explicit', 'true');
			if (m === 'dark') document.documentElement.classList.add('dark');
			else document.documentElement.classList.remove('dark');
		}, mode);
		const result = await cardBorder(page);
		ratios[mode] = result.ratio;
		colors[mode] = result.color;
	}

	expect(colors.light).not.toBe(colors.dark);
	expect(
		ratios.light,
		`light border ratio: ${ratios.light}`,
	).toBeGreaterThanOrEqual(3);
	expect(
		ratios.dark,
		`dark border ratio: ${ratios.dark}`,
	).toBeGreaterThanOrEqual(3);
});

for (const startMode of ['light', 'dark'] as const) {
	test(`theme toggle keeps text contrast above AA (start ${startMode})`, async ({
		page,
	}) => {
		await page.goto('/');
		await page.evaluate((mode) => {
			localStorage.setItem('theme', mode);
			localStorage.setItem('theme-explicit', 'true');
			if (mode === 'dark') document.documentElement.classList.add('dark');
			else document.documentElement.classList.remove('dark');
		}, startMode);
		await page.waitForTimeout(400);

		const samples: number[] = [];
		await page.locator('#theme-toggle').click();
		for (let i = 0; i < 8; i++) {
			samples.push(await minContrast(page));
			await page.waitForTimeout(25);
		}

		const worst = Math.min(...samples);
		expect(
			worst,
			`worst contrast during toggle: ${worst}`,
		).toBeGreaterThanOrEqual(4.5);
	});
}
