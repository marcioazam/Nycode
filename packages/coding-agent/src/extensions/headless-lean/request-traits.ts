/**
 * What the first request of a headless run says that changes the verification sentence (docs/specs/0002-headless-lean.md, item 13).
 * Each trait is read from the words of the request; one that is missed only leaves the usual sentence.
 */

/** It names tests, a test program, or a document that may ask for them. "latest" matches too, which only keeps the usual sentence. */
const MAY_WANT_TESTS =
	/test|spec|coverage|cobertura|prueba|unit[áa]rias\b|\b(?:probar|assert|su[ií]te|jest|junit|playwright|cypress|mocha|bats\b)|тест|测试|測試|テスト|테스트|\.(?:md|txt)\b|https?:/i;
export const mayWantTests = (request: string): boolean => MAY_WANT_TESTS.test(request);

const ASKS_BEST =
	/\bas (?:fast|quick|efficient|small|short|compact|light|cheap|accurate|precise|close)(?:ly|weight)?(?: [\w-]+){0,4} as (?:possible|(?:you|it) can)\b|\b(?:fast|small|short|cheap)est\b[^.!?\n]{0,40}\b(?:possible|you can)\b|\b(?:o|a|lo) m[aá]i?s (?:r[aá]pid|eficient|curt|cort|leve|compact|precis|barat)\w*(?: \w+){0,3} (?:poss[ií]vel|posible|que (?:der|conseguir|puedas))/i;
/** It asks for the best that can be reached of something that can be measured. "optimize" alone does not: it often comes with a target. */
export const asksBest = (request: string): boolean => ASKS_BEST.test(request);

/** The months in English, Portuguese and Spanish, whole or cut short. */
const MONTHS = [
	/\b(?:jan(?:uary|eiro)?|ene(?:ro)?)\b/i,
	/\b(?:feb(?:ruary|rero)?|fev(?:ereiro)?)\b/i,
	/\b(?:mar(?:ch|ço|zo)?)\b/i,
	/\b(?:apr(?:il)?|abr(?:il)?)\b/i,
	/\b(?:may(?:o)?|mai(?:o)?)\b/i,
	/\b(?:june?|junho|junio)\b/i,
	/\b(?:july?|julho|julio)\b/i,
	/\b(?:aug(?:ust)?|ago(?:sto)?)\b/i,
	/\b(?:sept?(?:ember|iembre)?|set(?:embro)?)\b/i,
	/\b(?:oct(?:ober|ubre)?|out(?:ubro)?)\b/i,
	/\b(?:nov(?:ember|embro|iembre)?)\b/i,
	/\b(?:dec(?:ember)?|dez(?:embro)?|dic(?:iembre)?)\b/i,
];
/** What a date may have before its year. Any other word ends it: "as of now, use the 2024 schema" fixes no date. */
const DATE_WORDS = [
	String.raw`\d{1,2}(?:st|nd|rd|th|[ºª])?|q[1-4]|early|mid|late|start|beginning|middle|end|first|second|third|fourth|last|half|quarter`,
	"day|week|year|spring|summer|autumn|fall|winter|the|of|in|on|de|del|do|da|el|o|ano|año|fim|final|fins|finais|finales",
	"in[íi]cios?|come[çc]o|comienzos|principios|meados|mediados",
	...MONTHS.map((names) => names.source),
].join("|");
const ON_DATE =
	"as (?:of|at)|em vigor em|en vigor en|vigentes? e[mn]|como (?:era|estava)m? em|como (?:era|estaba)n? en".replaceAll(
		" ",
		String.raw`\s{1,20}`,
	);
/** After one of these "as of" says since when, not on which date. */
const SINCE = "deprecated|obsolete|removed|retired|renamed|added|introduced|required|mandatory|effective";
/** "as of <date>" in English, Portuguese and Spanish: the words before the year, the year, and the month of an ISO date. */
const AS_OF = new RegExp(
	String.raw`\b(?<!\b(?:${SINCE})\s{1,20})(?:${ON_DATE})\s{1,20}((?:(?:${DATE_WORDS})[\s.,/-]{1,20}){0,8})(?<!\bthe\s{1,20})((?:19|20)\d\d)(?:[-/](0[1-9]|1[0-2])(?!\d))?(?!\d|\.\d)`,
	"gi",
);

/** It fixes a date that is over: what the run finds now may be newer. */
export function fixesPastDate(request: string, now = new Date()): boolean {
	for (const [, words = "", year, iso] of request.matchAll(AS_OF)) {
		const month = iso ? Number(iso) - 1 : MONTHS.findIndex((names) => names.test(words));
		// the first day after the period that the request names: a month, or a whole year
		const end = month < 0 ? new Date(Number(year) + 1, 0) : new Date(Number(year), month + 1);
		if (end <= now) return true;
	}
	return false;
}
