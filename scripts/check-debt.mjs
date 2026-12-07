import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

export function untrackedDebt(source, python = false) {
  // Consume quoted literals before comments so examples inside strings are not debt.
  const quoted =
    /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`/
      .source
  const comments = python ? /#[^\r\n]*/.source : /\/\/[^\r\n]*|\/\*[\s\S]*?\*\//.source
  const tokens = new RegExp(`${quoted}|(${comments})`, "g")
  const failures = []
  let lineNumber = 1
  let offset = 0
  for (const token of source.matchAll(tokens)) {
    lineNumber += source.slice(offset, token.index).split("\n").length - 1
    if (token[1]) {
      token[1].split(/\r?\n/).forEach((line, index) => {
        const marker = line.match(/\b(?:TODO|FIXME|XXX)\b(.*)/i)
        if (
          marker &&
          !/(?:\b[A-Z][A-Z0-9]+-\d+\b|(?:^|\s|\()#\d+\b|https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/issues\/\d+\b)/.test(
            marker[1]
          )
        ) {
          failures.push(lineNumber + index)
        }
      })
    }
    lineNumber += token[0].split("\n").length - 1
    offset = token.index + token[0].length
  }
  return failures
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL("../", import.meta.url))
  const files = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    {
      cwd: root,
      encoding: "utf8",
    }
  ).split("\0")
  const failures = [...new Set(files)]
    .filter((file) =>
      /^(?:app|components|hooks|lib|scripts|__tests__|e2e|backend\/src)\/.*\.(?:[cm]?[jt]sx?|java|py)$/.test(
        file
      )
    )
    .filter((file) => !file.startsWith("components/ui/"))
    .flatMap((file) => {
      let source
      try {
        source = readFileSync(resolve(root, file), "utf8")
      } catch (error) {
        if (error.code === "ENOENT") return []
        throw error
      }
      return untrackedDebt(source, file.endsWith(".py")).map(
        (line) =>
          `${file}:${line}: debt marker needs an issue reference (#123, TEAM-123, or GitHub issue URL)`
      )
    })
  if (failures.length) {
    console.error(failures.join("\n"))
    process.exitCode = 1
  } else {
    console.log("All source debt markers have issue references.")
  }
}
