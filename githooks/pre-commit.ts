import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const lintExtensions = new Set([
	'.astro',
	'.cjs',
	'.js',
	'.mjs',
	'.ts',
	'.tsx',
]);
const formatExtensions = new Set([
	'.cjs',
	'.js',
	'.json',
	'.md',
	'.mjs',
	'.ts',
	'.tsx',
]);

export const stagedDiffArgs = [
	'diff',
	'-z',
	'--cached',
	'--name-only',
	'--diff-filter=ACMR',
] as const;

export type CommandResult = {
	exitCode: number | null;
	stdout: Uint8Array;
};

export function extensionOf(path: string): string {
	const base = path.split(/[/\\]/).pop() ?? path;
	const dot = base.lastIndexOf('.');
	if (dot <= 0) return '';
	return base.slice(dot);
}

export function stagedPaths(output: string): string[] {
	return output.split('\0').filter((path) => path.length > 0);
}

export function isLintPath(path: string): boolean {
	if (isSkippedPath(path)) return false;
	return lintExtensions.has(extensionOf(path));
}

export function isFormatPath(path: string): boolean {
	if (isSkippedPath(path)) return false;
	return formatExtensions.has(extensionOf(path));
}

export function lintArgs(configDir: string, files: string[]): string[] {
	return [
		'--no-script',
		'--config',
		join(configDir, '.oxlintrc.json'),
		'--ignore-path',
		join(configDir, '.gitignore'),
		...files,
	];
}

export function formatArgs(configDir: string, files: string[]): string[] {
	return ['--check', '--config', join(configDir, '.oxfmtrc.json'), ...files];
}

export async function checkStaged(deps: {
	diff: () => CommandResult;
	readIndex: (path: string) => CommandResult;
	run: (bin: string, args: string[]) => Promise<number>;
	configDir: string;
}): Promise<number> {
	const diff = deps.diff();
	if ((diff.exitCode ?? 1) !== 0) return diff.exitCode ?? 1;
	const files = stagedPaths(new TextDecoder().decode(diff.stdout));
	const lint = files.filter(isLintPath);
	const format = files.filter(isFormatPath);
	if (lint.length === 0 && format.length === 0) return 0;

	const root = await mkdtemp(join(tmpdir(), 'pre-commit-'));
	try {
		const written = new Map<string, string>();
		for (const path of unique([...lint, ...format])) {
			const blob = deps.readIndex(path);
			if ((blob.exitCode ?? 1) !== 0) return blob.exitCode ?? 1;
			const dest = join(root, path);
			await mkdir(dirname(dest), { recursive: true });
			await writeFile(dest, blob.stdout);
			written.set(path, dest);
		}
		if (lint.length > 0) {
			const code = await deps.run(
				'lint',
				lintArgs(
					deps.configDir,
					lint.map((path) => written.get(path) ?? path),
				),
			);
			if (code !== 0) return code;
		}
		if (format.length > 0) {
			const code = await deps.run(
				'fmt',
				formatArgs(
					deps.configDir,
					format.map((path) => written.get(path) ?? path),
				),
			);
			if (code !== 0) return code;
		}
		return 0;
	} finally {
		await rm(root, { recursive: true, force: true });
	}
}

function isSkippedPath(path: string): boolean {
	const normalized = path.replaceAll('\\', '/');
	if (normalized === 'public' || normalized.startsWith('public/')) return true;
	if (normalized.includes('/public/')) return true;
	if (normalized === 'src/styles/styles.css') return true;
	if (normalized === 'src/env.d.ts') return true;
	return false;
}

function unique(paths: string[]): string[] {
	return [...new Set(paths)];
}

if (import.meta.main) process.exit(await main());

async function main(): Promise<number> {
	const cwd = process.cwd();
	return checkStaged({
		configDir: cwd,
		diff: () => git(cwd, [...stagedDiffArgs]),
		readIndex: (path) => git(cwd, ['cat-file', 'blob', `:${path}`]),
		run,
	});
}

function git(cwd: string, args: string[]): CommandResult {
	const result = Bun.spawnSync(['git', ...args], {
		cwd,
		stdout: 'pipe',
		stderr: 'inherit',
	});
	return {
		exitCode: result.exitCode,
		stdout: result.stdout ?? new Uint8Array(),
	};
}

async function run(bin: string, args: string[]): Promise<number> {
	const proc = Bun.spawn(['bun', bin, ...args], {
		stdin: 'inherit',
		stdout: 'inherit',
		stderr: 'inherit',
	});
	return proc.exited;
}
