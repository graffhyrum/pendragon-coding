if (import.meta.main) process.exit(main());

function main(): number {
	const probe = Bun.spawnSync(['git', 'rev-parse', '--is-inside-work-tree'], {
		stdout: 'pipe',
		stderr: 'pipe',
	});
	if (probe.stdout.toString().trim() !== 'true') return 0;
	const set = Bun.spawnSync(['git', 'config', 'core.hooksPath', 'githooks'], {
		stdout: 'inherit',
		stderr: 'inherit',
	});
	if ((set.exitCode ?? 1) !== 0) {
		console.error('postinstall: could not set core.hooksPath');
		return 0;
	}
	return 0;
}
