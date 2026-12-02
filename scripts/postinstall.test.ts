import { describe, expect, test } from 'bun:test';

import { installHooks } from './postinstall.ts';

describe('installHooks', () => {
	test('skips hook install when git is missing', () => {
		expect(
			installHooks(() => {
				throw new Error('ENOENT');
			}),
		).toBe(0);
	});

	test('skips hook install outside a work tree', () => {
		const calls: string[][] = [];
		const code = installHooks((command) => {
			calls.push(command);
			return { exitCode: 0, stdout: { toString: () => 'false\n' } };
		});
		expect(code).toBe(0);
		expect(calls).toEqual([['git', 'rev-parse', '--is-inside-work-tree']]);
	});
});
