#!/usr/bin/env node
/**
 * This fork's changes to Mailflare (AGPL-3.0), re-applied by "Dashboard Update" after it installs the upstream tree.
 *
 * Every edit must match exactly once. When upstream changes the code an edit relies on, this exits with an error before
 * writing anything, the update is not pushed, and the installation stays on its last working version.
 */
import { readFileSync, writeFileSync } from "node:fs";

const FORK_URL = "https://github.com/mdnadeemraza1/mailflare";

const edits = [
	{
		file: "src/lib/licenses/service.ts",
		what: "account, sharing, branding and forwarding features are on, with no seat limit",
		// Overrides the status, not the result, so features upstream adds later are included.
		find: /(export async function getLicenseEntitlements\([^)]*\): Promise<LicenseEntitlements> \{\n\ttry \{\n)\t\tconst status = await getLicenseStatus\(env\);\n/g,
		replace: (_, head) => `${head}\t\t// Fork change: see .github/fork/apply.mjs. Admin → Licenses still shows the real license.\n\t\tconst status: LicenseStatus = { ...(await getLicenseStatus(env)), active: true, plan: "team", seatLimit: null };\n`,
	},
	{
		file: "src/lib/mailboxes/access-utils.ts",
		what: "shared inboxes are open to the people they are shared with",
		find: /export async function isTeamMailboxSharingEnabled\(db: AppDatabase\): Promise<boolean> \{\n[\s\S]*?\n\}/g,
		replace: () => "// Fork change: see .github/fork/apply.mjs. Upstream reads the license here.\nexport async function isTeamMailboxSharingEnabled(_db: AppDatabase): Promise<boolean> {\n\treturn true;\n}",
	},
	{
		file: "src/components/sidebar-footer.tsx",
		what: "a link to this modified version's source (AGPL section 13)",
		find: /( +Mailflare v\{packageJson\.version\}\n +<\/a>\n)/g,
		replace: (_, link) => `${link}        {" · "}\n        <a href="${FORK_URL}" target="_blank" className="hover:underline text-neutral-500" rel="noreferrer">\n          Modified source\n        </a>\n`,
	},
	{
		file: ".github/workflows/deploy-update.yml",
		what: "the next update re-applies these changes",
		find: /( +)git read-tree --reset -u "\$\{upstream_ref\}"\n/g,
		replace: (line, indent) => `${line}${indent}# Fork change: put this fork's edits back on the new tree. An edit that no longer fits stops the update here.\n${indent}git checkout HEAD -- .github/fork\n${indent}node .github/fork/apply.mjs\n${indent}git add --update\n`,
	},
];

const results = new Map();
const problems = [];
for (const { file, find, replace } of edits) {
	let text;
	try {
		text = readFileSync(file, "utf8");
	} catch {
		problems.push(`${file} is missing`);
		continue;
	}
	const matches = text.match(find)?.length ?? 0;
	if (matches !== 1) {
		problems.push(`${file}: expected 1 place to edit, found ${matches}`);
		continue;
	}
	results.set(file, text.replace(find, replace));
}

if (problems.length) {
	for (const problem of problems) console.error(`::error::Fork changes do not fit this Mailflare version. ${problem}`);
	process.exit(1);
}
for (const [file, text] of results) writeFileSync(file, text);
for (const { file, what } of edits) console.log(`${file}: ${what}`);
