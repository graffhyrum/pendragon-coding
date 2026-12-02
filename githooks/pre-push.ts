export function defaultBranchName(originHead: string): string {
	const trimmed = originHead.trim();
	const name = trimmed.startsWith('origin/')
		? trimmed.slice('origin/'.length)
		: trimmed;
	if (name.length === 0) return 'main';
	return name;
}

export function pushesRef(input: string, branch: string): boolean {
	const dest = `refs/heads/${branch}`;
	for (const line of input.split('\n')) {
		if (line.split(' ')[2] === dest) return true;
	}
	return false;
}

if (import.meta.main) process.exit(await main());

async function main(): Promise<number> {
	const input = await new Response(Bun.stdin.stream()).text();
	if (!pushesRef(input, readDefaultBranch())) return 0;
	const proc = Bun.spawn(['bun', 'run', 'vet'], {
		stdin: 'inherit',
		stdout: 'inherit',
		stderr: 'inherit',
	});
	return proc.exited;
}

function readDefaultBranch(): string {
	const run = Bun.spawnSync(
		['git', 'rev-parse', '--abbrev-ref', 'origin/HEAD'],
		{ stdout: 'pipe', stderr: 'pipe' },
	);
	if ((run.exitCode ?? 1) !== 0) return 'main';
	return defaultBranchName(run.stdout.toString());
}
