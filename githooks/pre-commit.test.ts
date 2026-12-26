import { afterEach, describe, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
	checkStaged,
	extensionOf,
	formatArgs,
	isFormatPath,
	isLintPath,
	lintArgs,
	stagedDiffArgs,
	stagedPaths,
} from './pre-commit.ts';

const configDir = join(import.meta.dir, '..');
const repos: string[] = [];

afterEach(async () => {
	await Promise.all(
		repos.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
	);
});

describe('stagedPaths', () => {
	test('splits on NUL and keeps names that contain newlines', () => {
		expect(stagedPaths('src/a.ts\0\0README.md\0')).toEqual([
			'src/a.ts',
			'README.md',
		]);
		expect(stagedPaths('dir/a\nb.ts\0')).toEqual(['dir/a\nb.ts']);
	});
});

describe('stagedDiffArgs', () => {
	test('asks git for NUL-delimited staged names', () => {
		expect(stagedDiffArgs).toEqual([
			'diff',
			'-z',
			'--cached',
			'--name-only',
			'--diff-filter=ACMR',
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

describe('check arguments', () => {
	test('lints without --fix and formats with --check', () => {
		expect(lintArgs('/repo', ['/tmp/a.ts'])).not.toContain('--fix');
		expect(formatArgs('/repo', ['/tmp/a.ts'])).toContain('--check');
	});
});

describe('checkStaged', () => {
	test('writes the index blob and checks that file', async () => {
		const seen: string[] = [];
		const calls: string[][] = [];
		const code = await checkStaged({
			configDir: '/repo',
			diff: () => ({
				exitCode: 0,
				stdout: Buffer.from('src/a.ts\0'),
			}),
			readIndex: () => ({
				exitCode: 0,
				stdout: Buffer.from('export const value = 1;\n'),
			}),
			run: async (bin, args) => {
				calls.push([bin, ...args]);
				const file = args[args.length - 1];
				if (file === undefined) return 1;
				seen.push(await readFile(file, 'utf8'));
				return 0;
			},
		});
		expect(code).toBe(0);
		expect(seen).toEqual([
			'export const value = 1;\n',
			'export const value = 1;\n',
		]);
		expect(calls[0]?.[0]).toBe('lint');
		expect(calls[0]).toContain('--no-script');
		expect(calls[0]).not.toContain('--fix');
		expect(calls[1]?.[0]).toBe('fmt');
		expect(calls[1]).toContain('--check');
	});

	test('fails on staged syntax errors while the worktree is clean', async () => {
		const dir = await repo();
		const rel = 'src/sample.ts';
		await mkdir(join(dir, 'src'), { recursive: true });
		await writeFile(join(dir, rel), 'export const value = ;\n');
		git(dir, ['add', '--', rel]);
		await writeFile(join(dir, rel), 'export const value = 1;\n');
		expect(await check(dir)).not.toBe(0);
	});

	test('ignores unstaged worktree errors', async () => {
		const dir = await repo();
		const rel = `src/odd\nname.ts`;
		await mkdir(dirname(join(dir, rel)), { recursive: true });
		await writeFile(join(dir, rel), 'export const value = 1;\n');
		git(dir, ['add', '--', rel]);
		await writeFile(join(dir, rel), 'export const value = ;\n');
		expect(await check(dir)).toBe(0);
	});
});

async function repo(): Promise<string> {
	const dir = await mkdtemp(join(tmpdir(), 'pre-commit-repo-'));
	repos.push(dir);
	git(dir, ['init']);
	return dir;
}

function git(cwd: string, args: string[]): void {
	const result = Bun.spawnSync(['git', ...args], {
		cwd,
		stdout: 'pipe',
		stderr: 'pipe',
	});
	if ((result.exitCode ?? 1) !== 0) {
		throw new Error(result.stderr.toString());
	}
}

async function check(dir: string): Promise<number> {
	return checkStaged({
		configDir,
		diff: () => {
			const result = Bun.spawnSync(['git', ...stagedDiffArgs], {
				cwd: dir,
				stdout: 'pipe',
				stderr: 'pipe',
			});
			return {
				exitCode: result.exitCode,
				stdout: result.stdout ?? new Uint8Array(),
			};
		},
		readIndex: (path) => {
			const result = Bun.spawnSync(['git', 'cat-file', 'blob', `:${path}`], {
				cwd: dir,
				stdout: 'pipe',
				stderr: 'pipe',
			});
			return {
				exitCode: result.exitCode,
				stdout: result.stdout ?? new Uint8Array(),
			};
		},
		run: async (bin, args) => {
			const proc = Bun.spawn(['bun', bin, ...args], {
				stdout: 'pipe',
				stderr: 'pipe',
			});
			await proc.exited;
			return proc.exitCode ?? 1;
		},
	});
}
