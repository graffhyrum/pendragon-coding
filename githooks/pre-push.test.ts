import { describe, expect, test } from 'bun:test';

import { defaultBranchName, pushesRef } from './pre-push.ts';

describe('defaultBranchName', () => {
	test('strips the origin prefix and falls back to main', () => {
		expect(defaultBranchName('origin/main\n')).toBe('main');
		expect(defaultBranchName('')).toBe('main');
	});
});

describe('pushesRef', () => {
	test('matches only the default branch destination', () => {
		const feature =
			'refs/heads/cursor/quality-gate-alignment-cf86 111 refs/heads/cursor/quality-gate-alignment-cf86 000';
		const main = 'refs/heads/local 111 refs/heads/main 000';
		expect(pushesRef(feature, 'main')).toBe(false);
		expect(pushesRef(`${feature}\n${main}`, 'main')).toBe(true);
		expect(pushesRef('', 'main')).toBe(false);
	});
});
