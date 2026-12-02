import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
	defaultBranchName,
	localOidsForBranch,
	pushesRef,
	vetPushedObjects,
	withCommitWorktree,
} from './pre-push.ts';

const repos: string[] = [];

afterEach(async () => {
	await Promise.all(
		repos.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
	);
});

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

describe('localOidsForBranch', () => {
	test('returns the local object id and skips deletions and other refs', () => {
		const input = [
			'refs/heads/topic deadbeef refs/heads/main abcdef',
			'refs/heads/topic 000000000000 refs/heads/main abcdef',
			'refs/heads/topic cccccc refs/heads/feature dddddd',
		].join('\n');
		expect(localOidsForBranch(input, 'main')).toEqual(['deadbeef']);
	});
});

describe('vetPushedObjects', () => {
	test('vets the local object from stdin, not the current checkout', async () => {
		const { dir, first, second } = await commitPair();
		let seen = '';
		const code = await vetPushedObjects(
			`refs/heads/topic ${first} refs/heads/main ${second}\n`,
			'main',
			(oid) =>
				withCommitWorktree(
					oid,
					async (cwd) => {
						seen = await readFile(join(cwd, 'marker.txt'), 'utf8');
						return 0;
					},
					dir,
				),
		);
		expect(code).toBe(0);
		expect(seen).toBe('aaa\n');
	});

	test('stops on the first failing object and skips a clean non-main push', async () => {
		const calls: string[] = [];
		const failing = await vetPushedObjects(
			'refs/heads/a one refs/heads/main remote\nrefs/heads/b two refs/heads/main remote\n',
			'main',
			async (oid) => {
				calls.push(oid);
				return 4;
			},
		);
		expect(failing).toBe(4);
		expect(calls).toEqual(['one']);
		const skipped = await vetPushedObjects(
			'refs/heads/a one refs/heads/feature remote\n',
			'main',
			async () => {
				throw new Error('vet should not run');
			},
		);
		expect(skipped).toBe(0);
	});
});

async function commitPair(): Promise<{
	dir: string;
	first: string;
	second: string;
}> {
	const dir = await mkdtemp(join(tmpdir(), 'pre-push-repo-'));
	repos.push(dir);
	const git = (args: string[]): string => {
		const result = Bun.spawnSync(['git', ...args], {
			cwd: dir,
			stdout: 'pipe',
			stderr: 'pipe',
		});
		if ((result.exitCode ?? 1) !== 0) {
			throw new Error(result.stderr.toString());
		}
		return result.stdout.toString().trim();
	};
	git(['init']);
	git(['config', 'user.email', 'test@example.com']);
	git(['config', 'user.name', 'Test']);
	await writeFile(join(dir, 'marker.txt'), 'aaa\n');
	git(['add', 'marker.txt']);
	git(['-c', 'commit.gpgsign=false', 'commit', '-m', 'first']);
	const first = git(['rev-parse', 'HEAD']);
	await writeFile(join(dir, 'marker.txt'), 'bbb\n');
	git(['add', 'marker.txt']);
	git(['-c', 'commit.gpgsign=false', 'commit', '-m', 'second']);
	const second = git(['rev-parse', 'HEAD']);
	return { dir, first, second };
}
