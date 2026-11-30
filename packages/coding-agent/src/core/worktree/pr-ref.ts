export type PrProvider = "github" | "gitlab" | "bitbucket";

export interface PrRef {
	provider: PrProvider;
	number?: number;
	url: string;
	owner?: string;
	repo?: string;
	branch?: string;
}

const GITHUB_PR_URL = /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s]+)\/pull\/(\d+)(?:[/?#].*)?$/i;
const GITLAB_MR_MARKER = "/-/merge_requests/";
const BITBUCKET_PR_URL =
	/^https?:\/\/(?:www\.)?bitbucket\.org\/([^/\s]+)\/([^/\s]+)\/pull-requests\/(\d+)(?:[/?#].*)?$/i;
const BARE_PR_NUMBER = /^#?(\d+)$/;

/** Parses a GitHub PR URL, GitLab MR URL, Bitbucket PR URL, or bare PR number (`123` / `#123`). */
export function parsePrRef(raw: string): PrRef | undefined {
	const trimmed = raw.trim();
	if (!trimmed) return undefined;
	const gh = GITHUB_PR_URL.exec(trimmed);
	if (gh) {
		const num = Number(gh[3]);
		return {
			provider: "github",
			owner: gh[1],
			repo: gh[2],
			number: num,
			url: `https://github.com/${gh[1]}/${gh[2]}/pull/${num}`,
		};
	}
	const gl = parseGitlabMr(trimmed);
	if (gl) return gl;
	const bb = BITBUCKET_PR_URL.exec(trimmed);
	if (bb) {
		const num = Number(bb[3]);
		return {
			provider: "bitbucket",
			owner: bb[1],
			repo: bb[2],
			number: num,
			url: `https://bitbucket.org/${bb[1]}/${bb[2]}/pull-requests/${num}`,
		};
	}
	const bare = BARE_PR_NUMBER.exec(trimmed);
	if (bare) {
		return { provider: "github", number: Number(bare[1]), url: `#${bare[1]}` };
	}
	return undefined;
}

// URL parsing instead of one regex: a host pattern `[^/]*gitlab[^/]*` plus a lazy project path backtracked
// polynomially on hosts repeating "gitlab" (CodeQL js/polynomial-redos).
function parseGitlabMr(raw: string): PrRef | undefined {
	if (!/^https?:\/\//i.test(raw) || /\s/.test(raw)) return undefined;
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return undefined;
	}
	if (!url.hostname.includes("gitlab")) return undefined;
	const at = url.pathname.indexOf(GITLAB_MR_MARKER);
	if (at <= 1) return undefined;
	const project = url.pathname.slice(1, at);
	const rest = url.pathname.slice(at + GITLAB_MR_MARKER.length);
	const digits = /^(\d+)(?:\/|$)/.exec(rest);
	if (!digits) return undefined;
	const num = Number(digits[1]);
	const parts = project.split("/");
	return {
		provider: "gitlab",
		owner: parts.slice(0, -1).join("/") || undefined,
		repo: parts.at(-1),
		number: num,
		url: `https://${url.host}/${project}/-/merge_requests/${num}`,
	};
}

/** Returns true when a session's `prRef` matches a PR/MR URL, number, or branch query (used by `--from-pr` and `/resume`). */
export function matchesPrRef(candidate: PrRef | undefined, query: string): boolean {
	if (!candidate) return false;
	const parsed = parsePrRef(query);
	if (parsed) {
		if (parsed.url && !parsed.url.startsWith("#") && candidate.url.toLowerCase() === parsed.url.toLowerCase()) {
			return true;
		}
		if (parsed.number !== undefined && candidate.number === parsed.number) {
			if (parsed.url.startsWith("#")) return true;
			return candidate.provider === parsed.provider;
		}
	}
	const q = query.trim().toLowerCase();
	if (!q) return false;
	return (
		candidate.url.toLowerCase().includes(q) ||
		(candidate.branch !== undefined && candidate.branch.toLowerCase() === q)
	);
}
