// @vitest-environment node
import { globSync } from "node:fs"
import { join, relative } from "node:path"
import ts from "typescript"
import { expect, it } from "vitest"

const ROOT = join(__dirname, "..")

/**
 * A server module gets a reference function for whatever it takes from a
 * "use client" file. A component survives that; a class string, a number or a
 * list silently does not (`cn` drops a function). Such a value belongs in a
 * module without "use client".
 */
function constantsFromClientFiles() {
  const { options } = ts.parseJsonConfigFileContent(
    ts.readConfigFile(join(ROOT, "tsconfig.json"), ts.sys.readFile).config,
    ts.sys,
    ROOT
  )
  const entries = globSync("app/**/*.{ts,tsx}", { cwd: ROOT }).map((file) =>
    join(ROOT, file)
  )
  const program = ts.createProgram(entries, options)
  const checker = program.getTypeChecker()
  const isClient = (file: ts.SourceFile) =>
    file.statements.some(
      (line) =>
        ts.isExpressionStatement(line) &&
        ts.isStringLiteral(line.expression) &&
        line.expression.text === "use client"
    )
  const found: string[] = []
  const seen = new Set<ts.SourceFile>()
  // What the server runs: app's own files and all they import, up to "use client".
  const queue = entries.map((file) => program.getSourceFile(file)!)
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file) || isClient(file)) continue
    seen.add(file)
    for (const line of file.statements) {
      if (!ts.isImportDeclaration(line) && !ts.isExportDeclaration(line))
        continue
      const target =
        line.moduleSpecifier &&
        checker.getSymbolAtLocation(line.moduleSpecifier)
      const source = target?.declarations?.find(ts.isSourceFile)
      if (!target || !source || source.fileName.includes("/node_modules/"))
        continue
      if (!isClient(source)) {
        queue.push(source)
        continue
      }
      const clause = ts.isImportDeclaration(line)
        ? line.importClause?.namedBindings
        : line.exportClause
      if (!clause || !("elements" in clause)) continue
      for (const element of clause.elements) {
        const name = (element.propertyName ?? element.name).text
        let symbol = checker
          .getExportsOfModule(target)
          .find((exported) => exported.name === name)
        if (symbol && symbol.flags & ts.SymbolFlags.Alias)
          symbol = checker.getAliasedSymbol(symbol)
        if (!symbol || !(symbol.flags & ts.SymbolFlags.Value)) continue
        const type = checker.getTypeOfSymbol(symbol)
        if (
          !type.getCallSignatures().length &&
          !type.getConstructSignatures().length
        )
          found.push(
            `${relative(ROOT, file.fileName)}: ${name} from ${relative(ROOT, source.fileName)}`
          )
      }
    }
  }
  return { found, files: seen.size }
}

it('no server module takes a constant from a "use client" file', () => {
  const { found, files } = constantsFromClientFiles()
  expect(files).toBeGreaterThan(50)
  expect(found).toEqual([])
}, 60_000)
