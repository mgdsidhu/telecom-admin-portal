import assert from "node:assert/strict"
import test from "node:test"
import { ESLint } from "eslint"

const eslint = new ESLint()

async function violations(filePath, source, ruleId) {
  const [result] = await eslint.lintText(source, { filePath })
  return result.messages.filter((message) => message.ruleId === ruleId)
}

test("layer boundaries reject alias and relative upward imports", async () => {
  for (const [file, target] of [
    ["lib/check.ts", "hooks/use-customers"],
    ["lib/check.ts", "components/button"],
    ["hooks/check.ts", "components/button"],
    ["hooks/check.ts", "app/page"],
    ["components/check.ts", "app/page"],
  ]) {
    for (const prefix of ["@/", "../", "../../"]) {
      assert.equal(
        (await violations(file, `import "${prefix}${target}"`, "no-restricted-imports")).length,
        1,
        `${file} importing ${prefix}${target}`
      )
      assert.equal(
        (
          await violations(
            file,
            `export const load = () => import("${prefix}${target}")`,
            "no-restricted-syntax"
          )
        ).length,
        1,
        `${file} dynamically importing ${prefix}${target}`
      )
    }
  }
})

test("downward imports and the existing page useEffect rule remain valid", async () => {
  assert.equal(
    (
      await violations(
        "hooks/check.ts",
        'export const load = () => import("@/lib/utils")',
        "no-restricted-syntax"
      )
    ).length,
    0
  )
  assert.equal(
    (await violations("hooks/check.ts", 'import "@/lib/utils"', "no-restricted-imports")).length,
    0
  )
  assert.equal(
    (await violations("app/check.ts", 'import { useEffect } from "react"', "no-restricted-imports"))
      .length,
    1
  )
})

test("file length and complexity fail above their configured limits", async () => {
  const lines = (count) =>
    Array.from({ length: count }, (_, index) => `export const v${index} = 1`).join("\n")
  assert.equal((await violations("lib/check.ts", lines(400), "max-lines")).length, 0)
  assert.equal((await violations("lib/check.ts", lines(401), "max-lines")).length, 1)
  const branches = (count) =>
    `export function check(x: number) { ${"if (x) { x++ }\n".repeat(count)} return x }`
  assert.equal((await violations("lib/check.ts", branches(19), "complexity")).length, 0)
  assert.equal((await violations("lib/check.ts", branches(20), "complexity")).length, 1)
  assert.equal((await violations("components/ui/check.ts", lines(401), "max-lines")).length, 0)
})
