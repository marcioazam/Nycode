const { assert, path, test, source, LIMITS } = require("./fixtures.cjs");

test("keeps shared helpers aligned with the coverage-ledger validator", () => {
  // Destructured statically (not `module[name]`) so the re-exported helpers stay
  // traceable as used; the point of this test is that both validators expose them.
  const {
    LIMITS: findingsLimits,
    VISIBLE_CONTENT: findingsVisibleContent,
    PATH_FORBIDDEN_CHARACTER: findingsPathForbidden,
    WINDOWS_RESERVED_COMPONENT: findingsWindowsReserved,
    UNSAFE_DIAGNOSTIC_CHARACTER: findingsUnsafeDiagnostic,
    isSafeRelativeSourcePath,
    hasVisibleProse: findingsHasVisibleProse,
  } = require("../../validate-findings.cjs");
  const {
    LIMITS: ledgerLimits,
    VISIBLE_CONTENT: ledgerVisibleContent,
    PATH_FORBIDDEN_CHARACTER: ledgerPathForbidden,
    WINDOWS_RESERVED_COMPONENT: ledgerWindowsReserved,
    UNSAFE_DIAGNOSTIC_CHARACTER: ledgerUnsafeDiagnostic,
    isSafeRelativePath,
    hasVisibleProse: ledgerHasVisibleProse,
  } = require("../../validate-coverage-ledger.cjs");

  for (const [findingsRe, ledgerRe, name] of [
    [findingsVisibleContent, ledgerVisibleContent, "VISIBLE_CONTENT"],
    [findingsPathForbidden, ledgerPathForbidden, "PATH_FORBIDDEN_CHARACTER"],
    [findingsWindowsReserved, ledgerWindowsReserved, "WINDOWS_RESERVED_COMPONENT"],
    [findingsUnsafeDiagnostic, ledgerUnsafeDiagnostic, "UNSAFE_DIAGNOSTIC_CHARACTER"],
  ]) {
    assert.equal(findingsRe.source, ledgerRe.source, `${name} source`);
    assert.equal(findingsRe.flags, ledgerRe.flags, `${name} flags`);
  }

  const sharedLimitKeys = Object.keys(findingsLimits)
    .filter((key) => Object.prototype.hasOwnProperty.call(ledgerLimits, key))
    .sort();
  assert.deepEqual(sharedLimitKeys, ["inputBytes", "nestingDepth", "validationErrors"]);
  for (const key of sharedLimitKeys) {
    assert.equal(findingsLimits[key], ledgerLimits[key], `LIMITS.${key}`);
  }

  const pathCorpus = [
    "src/handler.js",
    "src/caf\u00e9/handler.js",
    "src/\u65e5\u672c\u8a9e/\u0444\u0430\u0439\u043b.ts",
    "src/cloc\u212a$.txt",
    "src/CLOCK$.txt",
    "src/con.txt",
    "CON",
    "src/COM\u00b9.log",
    "src/lpt\u00b3",
    "/etc/passwd",
    "../src/file.c",
    "src/../file.c",
    "src//file.c",
    "src\\file.c",
    "src/file:name.c",
    "~home/file.c",
    "C:/file.c",
    "src/file.c ",
    "src/file.c.",
    "src/file\u202ename.c",
    "src/file\u200b.js",
    "src/file\u034f.js",
    "src/file\ufe0f.js",
    "src/file\ud800name.c",
    "src/file\udc00name.c",
  ];
  for (const value of pathCorpus) {
    assert.equal(
      isSafeRelativeSourcePath(value),
      isSafeRelativePath(value),
      `path verdict diverges for ${JSON.stringify(value)}`,
    );
  }
  assert.equal(isSafeRelativeSourcePath("src/cloc\u212a$.txt"), false);
  assert.equal(isSafeRelativePath("src/cloc\u212a$.txt"), false);

  const proseCorpus = [
    "Valid prose.",
    "caf\u00e9",
    "",
    " \t\r\n",
    "\u200b",
    "\u034f",
    "\ufe0f",
    "\ud800",
    "\udc00",
    "visible\ud800",
  ];
  for (const value of proseCorpus) {
    assert.equal(
      findingsHasVisibleProse(value),
      ledgerHasVisibleProse(value),
      `prose verdict diverges for ${JSON.stringify(value)}`,
    );
  }
});
