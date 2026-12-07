import assert from "node:assert/strict"
import test from "node:test"
import { spawnSync } from "node:child_process"
import { mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { untrackedDebt } from "./check-debt.mjs"

test("CLI scans untracked unit and E2E test sources", () => {
  const root = fileURLToPath(new URL("../", import.meta.url))
  const directories = []
  try {
    for (const parent of ["__tests__", "e2e"]) {
      directories.push(mkdtempSync(join(root, parent, "debt-fixture-")))
    }
    const files = directories.map((directory) => join(directory, "fixture.ts"))
    for (const file of files) writeFileSync(file, "// TODO: fix\n")
    const run = () =>
      spawnSync(process.execPath, ["scripts/check-debt.mjs"], { cwd: root, encoding: "utf8" })
    const rejected = run()
    assert.equal(rejected.status, 1)
    for (const directory of directories)
      assert.ok(rejected.stderr.includes(directory.split("/").pop()))
    for (const file of files) writeFileSync(file, "// TODO #123: fix\n")
    assert.equal(run().status, 0)
  } finally {
    for (const directory of directories) rmSync(directory, { recursive: true })
  }
})

test("rejects untracked debt in supported comment forms", () => {
  assert.deepEqual(
    untrackedDebt("// TODO: fix\n/* FIXME later\n * XXX later\n */\nwork() // TODO later"),
    [1, 2, 3, 5]
  )
  assert.deepEqual(untrackedDebt("x = 4 // 2 # TODO later\n# FIXME later", true), [1, 2])
})

test("accepts local, tracker, and GitHub issue references", () => {
  assert.deepEqual(
    untrackedDebt(
      "// TODO (#123): fix\n// FIXME TEAM-42: fix\n// TODO https://github.com/org/repo/issues/12"
    ),
    []
  )
})

test("does not treat ordinary strings or prose as debt comments", () => {
  assert.deepEqual(
    untrackedDebt('const marker = "TODO"\nTODO in documentation\n// normal comment'),
    []
  )
  assert.deepEqual(untrackedDebt("// TODO #not-an-issue\n// FIXME no issue\r\n"), [1, 2])
  assert.deepEqual(
    untrackedDebt('const example = "work() // TODO later"\nconst x = `// FIXME later`'),
    []
  )
  assert.deepEqual(
    untrackedDebt('"""# TODO example"""\nx = "# FIXME example"\n# TODO fix', true),
    [3]
  )
})
