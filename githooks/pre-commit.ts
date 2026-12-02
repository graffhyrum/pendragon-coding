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

export function extensionOf(path: string): string {
	const base = path.split(/[/\\]/).pop() ?? path;
	const dot = base.lastIndexOf('.');
	if (dot <= 0) return '';
	return base.slice(dot);
}

export function stagedPaths(output: string): string[] {
	return output
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line.length > 0);
}

export function isLintPath(path: string): boolean {
	if (isSkippedPath(path)) return false;
	return lintExtensions.has(extensionOf(path));
}

export function isFormatPath(path: string): boolean {
	if (isSkippedPath(path)) return false;
	return formatExtensions.has(extensionOf(path));
}

function isSkippedPath(path: string): boolean {
	const normalized = path.replaceAll('\\', '/');
	if (normalized === 'public' || normalized.startsWith('public/')) return true;
	if (normalized.includes('/public/')) return true;
	if (normalized === 'src/styles/styles.css') return true;
	if (normalized === 'src/env.d.ts') return true;
	return false;
}

if (import.meta.main) process.exit(await main());

async function main(): Promise<number> {
	const diff = Bun.spawnSync(
		['git', 'diff', '--cached', '--name-only', '--diff-filter=ACMR'],
		{ stdout: 'pipe', stderr: 'inherit' },
	);
	if ((diff.exitCode ?? 1) !== 0) return diff.exitCode ?? 1;
	const files = stagedPaths(diff.stdout.toString());
	const lint = files.filter(isLintPath);
	const format = files.filter(isFormatPath);
	if (lint.length > 0) {
		const code = await run('oxlint', ['--ignore-path', '.gitignore', ...lint]);
		if (code !== 0) return code;
	}
	if (format.length > 0) {
		const code = await run('oxfmt', ['--check', ...format]);
		if (code !== 0) return code;
	}
	return 0;
}

async function run(bin: string, args: string[]): Promise<number> {
	const proc = Bun.spawn(['bunx', bin, ...args], {
		stdin: 'inherit',
		stdout: 'inherit',
		stderr: 'inherit',
	});
	return proc.exited;
}
