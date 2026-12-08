// Mutation tests targeting src/core/permissions/guard/lex/substitutions.ts: $(), backticks, process substitution.
import { describe, expect, it } from "vitest";
import {
	extractSubstitutions,
	FETCH_SUBST,
	PLAIN_SUBST,
} from "../../../../../../src/core/permissions/guard/lex/substitutions.ts";

const never = (): boolean => false;
const always = (): boolean => true;

describe("extractSubstitutions no substitution", () => {
	it("returns the input unchanged without substitution syntax", () => {
		expect(extractSubstitutions("echo hi", never)).toEqual(["echo hi", []]);
		expect(extractSubstitutions("echo $x", never)).toEqual(["echo $x", []]);
		expect(extractSubstitutions("echo a < b > c", never)).toEqual(["echo a < b > c", []]);
	});
});

describe("extractSubstitutions $()", () => {
	it("replaces $(...) with the plain marker", () => {
		expect(extractSubstitutions("echo $(id) done", never)).toEqual([`echo ${PLAIN_SUBST} done`, ["id"]]);
	});

	it("uses the fetch marker when isFetch matches", () => {
		expect(extractSubstitutions("echo $(curl x)", always)).toEqual([`echo ${FETCH_SUBST}`, ["curl x"]]);
		expect(extractSubstitutions("echo $(curl x)", never)).toEqual([`echo ${PLAIN_SUBST}`, ["curl x"]]);
	});

	it("extracts nested parentheses as one inner", () => {
		expect(extractSubstitutions("$(echo $(id))", never)).toEqual([PLAIN_SUBST, ["echo $(id)"]]);
	});

	it("extracts several substitutions", () => {
		expect(extractSubstitutions("$(a) x $(b)", never)).toEqual([`${PLAIN_SUBST} x ${PLAIN_SUBST}`, ["a", "b"]]);
	});

	it("an unclosed $( swallows the rest", () => {
		expect(extractSubstitutions("echo $(id", never)).toEqual([`echo ${PLAIN_SUBST}`, ["id"]]);
	});

	it("keeps $( inside single quotes", () => {
		expect(extractSubstitutions("echo '$(id)'", never)).toEqual(["echo '$(id)'", []]);
	});

	it("reads $( inside double quotes", () => {
		expect(extractSubstitutions('echo "$(id)"', never)).toEqual([`echo "${PLAIN_SUBST}"`, ["id"]]);
	});

	it("keeps an escaped $(", () => {
		expect(extractSubstitutions("echo \\$(id)", never)).toEqual(["echo \\$(id)", []]);
	});

	it("keeps $( inside a comment", () => {
		expect(extractSubstitutions("echo x # $(id)", never)).toEqual(["echo x # $(id)", []]);
		expect(extractSubstitutions("x # $(id)\n$(b)", never)).toEqual([`x # $(id)\n${PLAIN_SUBST}`, ["b"]]);
	});

	it("a comment only starts at a word start", () => {
		const [text, inners] = extractSubstitutions("echo x#y $(id)", never);
		expect(text).toBe(`echo x#y ${PLAIN_SUBST}`);
		expect(inners).toEqual(["id"]);
	});
});

describe("extractSubstitutions backticks", () => {
	it("replaces backticks with the plain marker", () => {
		expect(extractSubstitutions("echo `id` done", never)).toEqual([`echo ${PLAIN_SUBST} done`, ["id"]]);
		expect(extractSubstitutions("echo `curl x`", always)).toEqual([`echo ${FETCH_SUBST}`, ["curl x"]]);
	});

	it("an escaped backtick inside does not close it", () => {
		expect(extractSubstitutions("echo `a\\`b` x", never)).toEqual([`echo ${PLAIN_SUBST} x`, ["a\\`b"]]);
	});

	it("an unclosed backtick swallows the rest", () => {
		expect(extractSubstitutions("echo `id", never)).toEqual([`echo ${PLAIN_SUBST}`, ["id"]]);
	});

	it("keeps backticks inside single quotes", () => {
		expect(extractSubstitutions("echo '`id`'", never)).toEqual(["echo '`id`'", []]);
	});
});

describe("extractSubstitutions process substitution", () => {
	it("replaces <( and >( outside quotes", () => {
		expect(extractSubstitutions("diff <(a) >(b)", never)).toEqual([`diff ${PLAIN_SUBST} ${PLAIN_SUBST}`, ["a", "b"]]);
	});

	it("keeps <( inside quotes", () => {
		expect(extractSubstitutions("echo '<(a)'", never)).toEqual(["echo '<(a)'", []]);
		expect(extractSubstitutions('echo "<(a)"', never)).toEqual(['echo "<(a)"', []]);
	});

	it("a < not followed by ( is kept", () => {
		expect(extractSubstitutions("echo a <x", never)).toEqual(["echo a <x", []]);
	});

	it("extracts <( alone, with no other substitution syntax present", () => {
		expect(extractSubstitutions("cat <(ls)", never)).toEqual([`cat ${PLAIN_SUBST}`, ["ls"]]);
	});

	it("extracts >( alone, with no other substitution syntax present", () => {
		expect(extractSubstitutions("cat >(ls)", never)).toEqual([`cat ${PLAIN_SUBST}`, ["ls"]]);
	});

	it("a plain character before ( is not a substitution", () => {
		expect(extractSubstitutions("echo $(a) x(y)", never)).toEqual([`echo ${PLAIN_SUBST} x(y)`, ["a"]]);
	});
});

describe("extractSubstitutions quoting edge cases", () => {
	it("an escaped quote inside double quotes does not close them", () => {
		expect(extractSubstitutions('echo "a\\"b" $(x)', never)).toEqual([`echo "a\\"b" ${PLAIN_SUBST}`, ["x"]]);
	});

	it("a double quote inside single quotes is literal", () => {
		expect(extractSubstitutions(`echo 'a"b' $(x)`, never)).toEqual([`echo 'a"b' ${PLAIN_SUBST}`, ["x"]]);
	});

	it("a closed quote re-enables substitution scanning", () => {
		expect(extractSubstitutions("'a'$(x)", never)).toEqual([`'a'${PLAIN_SUBST}`, ["x"]]);
	});

	it("a closed single quote lets a later single quote stay literal", () => {
		expect(extractSubstitutions("'a' '$(x)'", never)).toEqual(["'a' '$(x)'", []]);
		expect(extractSubstitutions("\"a\" '$(x)'", never)).toEqual(["\"a\" '$(x)'", []]);
	});

	it("a parameter expansion is not a command substitution", () => {
		expect(extractSubstitutions("echo $x $(y)", never)).toEqual([`echo $x ${PLAIN_SUBST}`, ["y"]]);
	});
});
