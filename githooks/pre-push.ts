import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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

export function localOidsForBranch(input: string, branch: string): string[] {
	const dest = `refs/heads/${branch}`;
	const oids: string[] = [];
	for (const raw of input.split('\n')) {
		const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
		if (line.length === 0) continue;
		const parts = line.split(' ');
		const localOid = parts[1];
		if (parts[2] !== dest || localOid === undefined || localOid.length === 0) {
			continue;
		}
		if (/^0+$/.test(localOid)) continue;
		oids.push(localOid);
	}
	return oids;
}

export async function vetPushedObjects(
	input: string,
	branch: string,
	vetOid: (oid: string) => Promise<number>,
): Promise<number> {
	for (const oid of localOidsForBranch(input, branch)) {
		const code = await vetOid(oid);
		if (code !== 0) return code;
	}
	return 0;
}

export async function withCommitWorktree(
	oid: string,
	run: (cwd: string) => Promise<number>,
	gitCwd: string = process.cwd(),
): Promise<number> {
	const parent = await mkdtemp(join(tmpdir(), 'pre-push-'));
	const dir = join(parent, 'wt');
	const add = Bun.spawnSync(['git', 'worktree', 'add', '--detach', dir, oid], {
		cwd: gitCwd,
		stdout: 'pipe',
		stderr: 'pipe',
	});
	if ((add.exitCode ?? 1) !== 0) {
		await rm(parent, { recursive: true, force: true });
		return add.exitCode ?? 1;
	}
	try {
		return await run(dir);
	} finally {
		Bun.spawnSync(['git', 'worktree', 'remove', '--force', dir], {
			cwd: gitCwd,
			stdout: 'pipe',
			stderr: 'pipe',
		});
		await rm(parent, { recursive: true, force: true });
	}
}

if (import.meta.main) process.exit(await main());

async function main(): Promise<number> {
	const input = await new Response(Bun.stdin.stream()).text();
	const cwd = process.cwd();
	return vetPushedObjects(input, readDefaultBranch(cwd), (oid) =>
		withCommitWorktree(oid, (dir) => vetCheckout(dir), cwd),
	);
}

async function vetCheckout(cwd: string): Promise<number> {
	const install = Bun.spawnSync(['bun', 'install', '--frozen-lockfile'], {
		cwd,
		stdin: 'inherit',
		stdout: 'inherit',
		stderr: 'inherit',
	});
	if ((install.exitCode ?? 1) !== 0) return install.exitCode ?? 1;
	const proc = Bun.spawn(['bun', 'run', 'vet'], {
		cwd,
		stdin: 'inherit',
		stdout: 'inherit',
		stderr: 'inherit',
	});
	return proc.exited;
}

function readDefaultBranch(cwd: string): string {
	const run = Bun.spawnSync(
		['git', 'rev-parse', '--abbrev-ref', 'origin/HEAD'],
		{ cwd, stdout: 'pipe', stderr: 'pipe' },
	);
	if ((run.exitCode ?? 1) !== 0) return 'main';
	return defaultBranchName(run.stdout.toString());
}
