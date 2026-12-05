import type { Plugin } from '@opencode-ai/plugin';

const MAX_OUTPUT_CHARS = 8000;
const LOOP_LIMIT = 3;

export const VetStopPlugin: Plugin = async ({ client, directory }) => {
	const attempts = new Map<string, number>();
	const running = new Set<string>();

	return {
		event: async ({ event }) => {
			if ((event as { type?: string }).type !== 'session.idle') {
				return;
			}

			const sessionID = (event as { properties?: { sessionID?: string } })
				.properties?.sessionID;
			if (!sessionID) {
				return;
			}
			if (running.has(sessionID)) {
				return;
			}

			running.add(sessionID);
			try {
				const proc = Bun.spawn(['bun', 'vet'], {
					cwd: directory,
					stdout: 'pipe',
					stderr: 'pipe',
				});

				const [stdout, stderr, exitCode] = await Promise.all([
					new Response(proc.stdout).text(),
					new Response(proc.stderr).text(),
					proc.exited,
				]);

				if (exitCode === 0) {
					attempts.delete(sessionID);
					return;
				}

				const count = (attempts.get(sessionID) ?? 0) + 1;
				attempts.set(sessionID, count);
				if (count > LOOP_LIMIT) {
					attempts.delete(sessionID);
					return;
				}

				const combined = [stdout, stderr]
					.filter((chunk) => chunk.length > 0)
					.join('\n')
					.trim();
				const output =
					combined.length > MAX_OUTPUT_CHARS
						? combined.slice(-MAX_OUTPUT_CHARS)
						: combined;

				const text = [
					'Quality gate failed: `bun vet` must exit 0 before this session can end.',
					'Fix every error and warning, then run `bun vet` again.',
					output.length > 0 ? `\`\`\`\n${output}\n\`\`\`` : '',
				]
					.filter((part) => part.length > 0)
					.join('\n');

				await client.session.promptAsync({
					path: { id: sessionID },
					query: { directory },
					body: { parts: [{ type: 'text', text }] },
				});
			} catch (error) {
				console.error('[vet-stop] failed', error);
				await client.session
					.promptAsync({
						path: { id: sessionID },
						query: { directory },
						body: {
							parts: [
								{
									type: 'text',
									text: 'Quality gate error: the vet stop hook crashed. Run `bun vet` manually, fix failures, and retry.',
								},
							],
						},
					})
					.catch(() => undefined);
			} finally {
				running.delete(sessionID);
			}
		},
	};
};

export default VetStopPlugin;
