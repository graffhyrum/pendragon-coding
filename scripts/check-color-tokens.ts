import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = 'src';
const BASELINE_PATH = '.color-token-baseline.json';

type Counts = Record<string, number>;

function sourceFiles(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) {
			out.push(...sourceFiles(path));
			continue;
		}
		if (!/\.(astro|css|ts)$/.test(entry.name)) continue;
		if (/\.(test|spec)\.ts$/.test(entry.name)) continue;
		if (relative(ROOT, path).startsWith('e2e')) continue;
		out.push(path);
	}
	return out;
}

const RAW_GREEN =
	/\b(?:dark:|hover:|focus-visible:|focus-within:)?(?:text|border|divide)-green-[0-9]{2,3}\b/g;
const OTHER_PALETTE = /\b(slate|emerald|stone|zinc|gray|neutral)-[0-9]{2,3}\b/g;
const OUTLINE_BUTTON =
	/border border-line[^"']*px-5 py-2\.5[^"']*no-underline/g;

function countMatches(files: string[], pattern: RegExp): Counts {
	const counts: Counts = {};
	for (const file of files) {
		const text = readFileSync(file, 'utf8');
		const matches = text.match(pattern);
		if (matches?.length) counts[file] = matches.length;
	}
	return counts;
}

const files = sourceFiles(ROOT);
const currentRaw = countMatches(files, RAW_GREEN);
const currentOther = countMatches(files, OTHER_PALETTE);
const outlineHits = countMatches(
	files.filter((file) => file.endsWith('.astro')),
	OUTLINE_BUTTON,
);
const baseline = JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as {
	rawGreen: Counts;
	otherPalette: Counts;
};

const violations: string[] = [];

for (const [file, count] of Object.entries(currentOther)) {
	const allowed = baseline.otherPalette[file] ?? 0;
	if (count > allowed) {
		violations.push(
			`${file}: non-green palette utilities grew from ${allowed} to ${count}. Keep green as the brand color. Use text-ink, text-accent, text-muted, or border-line.`,
		);
	}
}

for (const [file, count] of Object.entries(currentRaw)) {
	const allowed = baseline.rawGreen[file] ?? 0;
	if (count > allowed) {
		violations.push(
			`${file}: raw green text or border utilities grew from ${allowed} to ${count}. Use the semantic tokens in src/styles/styles.css.`,
		);
	}
}

if (Object.keys(outlineHits).length > 0) {
	for (const file of Object.keys(outlineHits)) {
		violations.push(
			`${file}: duplicated outline button classes. Use the .btn-outline class.`,
		);
	}
}

if (violations.length) {
	console.error('Color token check failed:');
	for (const line of violations) console.error(`  ${line}`);
	process.exit(1);
}

console.log('Color token check passed.');
