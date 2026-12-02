if (import.meta.main) process.exit(main());

type SpawnResult = {
	exitCode: number | null;
	stdout?: { toString(): string };
};

type Spawn = (
	command: string[],
	options: { stdout: 'pipe' | 'inherit'; stderr: 'pipe' | 'inherit' },
) => SpawnResult;

export function installHooks(spawn: Spawn): number {
	let probe: SpawnResult;
	try {
		probe = spawn(['git', 'rev-parse', '--is-inside-work-tree'], {
			stdout: 'pipe',
			stderr: 'pipe',
		});
	} catch {
		return 0;
	}
	if ((probe.exitCode ?? 1) !== 0) return 0;
	if (probe.stdout?.toString().trim() !== 'true') return 0;
	let set: SpawnResult;
	try {
		set = spawn(['git', 'config', 'core.hooksPath', 'githooks'], {
			stdout: 'inherit',
			stderr: 'inherit',
		});
	} catch {
		return 0;
	}
	if ((set.exitCode ?? 1) !== 0) {
		console.error('postinstall: could not set core.hooksPath');
		return 0;
	}
	return 0;
}

function main(): number {
	return installHooks((command, options) => Bun.spawnSync(command, options));
}
