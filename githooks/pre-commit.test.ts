import { describe, expect, test } from 'bun:test';

import {
	extensionOf,
	isFormatPath,
	isLintPath,
	stagedPaths,
} from './pre-commit.ts';

describe('stagedPaths', () => {
	test('drops blank lines', () => {
		expect(stagedPaths('src/a.ts\n\nREADME.md\n')).toEqual([
			'src/a.ts',
			'README.md',
		]);
	});
});

describe('extensionOf', () => {
	test('reads the final extension', () => {
		expect(extensionOf('src/scripts/theme-init.test.ts')).toBe('.ts');
		expect(extensionOf('README')).toBe('');
	});
});

describe('isLintPath', () => {
	test('accepts source files and skips generated or ignored paths', () => {
		expect(isLintPath('githooks/pre-commit.ts')).toBe(true);
		expect(isLintPath('src/pages/index.astro')).toBe(true);
		expect(isLintPath('public/scripts/htmx.min.js')).toBe(false);
		expect(isLintPath('src/env.d.ts')).toBe(false);
		expect(isLintPath('src/styles/styles.css')).toBe(false);
		expect(isLintPath('README.md')).toBe(false);
	});
});

describe('isFormatPath', () => {
	test('checks text sources oxfmt formats and skips astro and public files', () => {
		expect(isFormatPath('githooks/pre-commit.ts')).toBe(true);
		expect(isFormatPath('README.md')).toBe(true);
		expect(isFormatPath('package.json')).toBe(true);
		expect(isFormatPath('src/pages/index.astro')).toBe(false);
		expect(isFormatPath('public/scripts/htmx.min.js')).toBe(false);
		expect(isFormatPath('src/styles/styles.css')).toBe(false);
	});
});
