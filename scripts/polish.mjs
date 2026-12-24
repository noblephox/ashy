#!/usr/bin/env node
/**
 * The polish loop's memory and its gates (.agents/skills/ashy-iterate/SKILL.md).
 * Agents look and judge; this script decides what counts:
 *
 * - a bug needs a rule quoted word for word from the rulebook, and a probe
 *   that measures it wrong now; the same probe has to pass after the fix;
 * - a second agent confirms or rejects, and a rejected finding never returns;
 * - one fix at a time, on its own branch; a page that changed without being
 *   named blocks it, and a dropped fix is undone;
 * - an open question is settled by quoting VISION.md, or it goes to the user;
 * - a scope is clean when everything in it was seen, twice, with nothing found.
 *
 *   npm run polish            what to do next (safe to run any time)
 *   npm run polish -- help    every command
 *
 * State lives in the git-ignored `.polish/`.
 */
import { execFile, execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseArgs, promisify } from "node:util"

import { compare, measure, shootAll, slug, snap, VIEWS, withBrowser, WORKERS } from "./polish/browser.mjs"
import { SCOPES, WIDE_OWNERS } from "./polish/scopes.mjs"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const DIR = join(ROOT, ".polish")
const LEDGER = join(DIR, "ledger.json")
const BASE_SHOTS = join(DIR, "base")
const AFTER_SHOTS = join(DIR, "after")
const STUDIO = join(ROOT, "app", "studio")
/** Not part of a fix: the user's open questions, and what `next dev` rewrites. */
const OUTSIDE = [":(exclude)app/studio", ":(exclude)tsconfig.json"]
/** The looks every page is compared in before and after a fix. */
const GUARD_VIEWS = ["1440-light", "1440-dark", "390-light"]
const CLEAN_ROUNDS = 2
const MAX_FIXING_ROUNDS = 3
const MAX_TRIES = 2
const MAX_TASTE = 4

class Refused extends Error {}
const refuse = (text) => {
  throw new Refused(text)
}

/* ── State ─────────────────────────────────────────────────────────────── */

const load = () =>
  existsSync(LEDGER)
    ? JSON.parse(readFileSync(LEDGER, "utf8"))
    : { version: 1, count: 0, active: null, scopes: {}, findings: [], base: null }

function save(ledger) {
  mkdirSync(DIR, { recursive: true })
  writeFileSync(`${LEDGER}.tmp`, JSON.stringify(ledger, null, 2) + "\n")
  renameSync(`${LEDGER}.tmp`, LEDGER)
}

/** For commands that take a while: others may have written the ledger since. */
function update(change) {
  const now = load()
  change(now)
  save(now)
}

/** Two runs at once would write over each other's pictures. */
function takeTurn() {
  const file = join(DIR, "busy")
  const other = existsSync(file) ? Number(readFileSync(file, "utf8")) : 0
  let alive = false
  try {
    alive = other > 0 && process.kill(other, 0)
  } catch {
    // That run is gone.
  }
  if (alive) refuse(`Another base or check is running (process ${other}). Wait for it.`)
  writeFileSync(file, String(process.pid))
  process.on("exit", () => rmSync(file, { force: true }))
}

const git = (...args) =>
  execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }).trimEnd()
const head = () => git("rev-parse", "HEAD")
const changedFiles = () =>
  [
    ...git("diff", "HEAD", "--name-only", "--", ".", ...OUTSIDE).split("\n"),
    ...git("ls-files", "--others", "--exclude-standard", "--", ".", ...OUTSIDE).split("\n"),
  ].filter(Boolean)

/** What the working tree holds now, so a check cannot vouch for later edits. */
function treeHash() {
  const hash = createHash("sha256").update(head())
  for (const file of changedFiles().sort()) {
    hash.update(`\0${file}\0`)
    if (existsSync(join(ROOT, file))) hash.update(readFileSync(join(ROOT, file)))
  }
  return hash.digest("hex")
}

function needCleanTree() {
  const files = changedFiles()
  if (files.length)
    refuse(`Uncommitted changes, so a dropped fix could not be undone safely:\n  ${files.slice(0, 12).join("\n  ")}${files.length > 12 ? `\n  ... ${files.length - 12} more` : ""}`)
}

function needBranch() {
  const branch = git("rev-parse", "--abbrev-ref", "HEAD")
  if (branch === "main" || branch === "HEAD")
    refuse("Kept fixes are commits, so the loop never runs on main. Make a branch: git switch -c polish/<name>")
}

const scopeOf = (id) => SCOPES.find((scope) => scope.id === id) ?? refuse(`No scope "${id}". One of: ${SCOPES.map((s) => s.id).join(", ")}`)
const find = (ledger, id) => ledger.findings.find((f) => f.id === id) ?? refuse(`No finding "${id}".`)
const activeState = (ledger) => (ledger.active ? ledger.scopes[ledger.active] : refuse("No scope is open. Run: polish start <scope>"))
const mine = (ledger, scope = ledger.active) => ledger.findings.filter((f) => f.scope === scope)
const isOpen = (f) => ["new", "confirmed", "fixing"].includes(f.status) || (f.status === "yours" && !f.forUser)

const say = (...lines) => console.log(lines.join("\n"))
const readJson = (path) => {
  if (!path) refuse("Give a JSON file.")
  try {
    return JSON.parse(readFileSync(resolve(path), "utf8"))
  } catch (error) {
    refuse(`Cannot read ${path}: ${error.message}`)
  }
}
const text = (value, least = 1) => typeof value === "string" && value.trim().length >= least

const BASE_URL = () => process.env.POLISH_URL ?? refuse("Set POLISH_URL to the running app, for example http://localhost:3000.")

/* ── Probes ────────────────────────────────────────────────────────────── */

const COMPARE = {
  "==": (a, b) => JSON.stringify(a) === JSON.stringify(b),
  "!=": (a, b) => JSON.stringify(a) !== JSON.stringify(b),
  "<=": (a, b) => typeof a === "number" && a <= b,
  ">=": (a, b) => typeof a === "number" && a >= b,
}
const wish = (probe) => (probe.test ? "it to pass" : `${probe.want.op} ${JSON.stringify(probe.want.value)}`)
const holds = (probe, value) => COMPARE[probe.want.op](value, probe.want.value)

function probeProblems(probe) {
  if (!probe) return ["has no probe"]
  // What no page can measure from inside (scripts that come late): a browser test, by file and title.
  if (probe.test) return /^e2e\/[\w-]+\.spec\.ts$/.test(probe.test.file) && existsSync(join(ROOT, probe.test.file)) && text(probe.test.title, 10) ? [] : ["probe.test needs file (e2e/*.spec.ts) and title"]
  const bad = []
  if (!text(probe.route) || !probe.route.startsWith("/")) bad.push("probe.route is not a path")
  if (probe.engine && !["chromium", "firefox", "webkit"].includes(probe.engine)) bad.push("probe.engine is not chromium, firefox or webkit")
  if (!VIEWS[probe.view]) bad.push(`probe.view is not one of ${Object.keys(VIEWS).join(", ")}`)
  if (!text(probe.measure)) bad.push("probe.measure is not an expression")
  if (!COMPARE[probe.want?.op] || probe.want.value === undefined) bad.push(`probe.want needs op (${Object.keys(COMPARE).join(" ")}) and value`)
  if (probe.steps && !Array.isArray(probe.steps)) bad.push("probe.steps is not a list")
  return bad
}

/** A finding measured by a browser test: "passed", or the first thing that failed. */
async function runTest({ file, title }) {
  const run = promisify(execFile)
  const args = ["playwright", "test", file, "-g", title, "--project=desktop", "--workers=2", "--retries=0", "--reporter=line", `--output=${join(DIR, "test")}`]
  const env = { ...process.env, PLAYWRIGHT_BASE_URL: BASE_URL() }
  const { stdout, code } = await run("npx", args, { cwd: ROOT, env, maxBuffer: 1 << 26 }).then((x) => ({ ...x, code: 0 }), (x) => x)
  const out = String(stdout ?? "")
  if (/No tests found/.test(out) || !/\d+ (passed|failed)/.test(out)) return { broken: `no test ran: ${out.trim().split("\n").at(-1)?.slice(0, 160)}` }
  const failed = /(\d+) failed/.exec(out)
  return code === 0 && !failed ? { value: "passed", ok: true } : { value: `${failed?.[1] ?? "some"} failed`, ok: false }
}

/** Measured twice: a value that moves proves nothing. `undefined` is a broken probe. */
async function runProbe(browser, probe) {
  if (probe.test) return runTest(probe.test)
  let values
  try {
    values = [await measure(browser, BASE_URL(), probe), await measure(browser, BASE_URL(), probe)]
  } catch (error) {
    // What it measured may be gone from the page: say so, do not stop everything.
    return { broken: `it threw: ${String(error.message ?? error).split("\n")[0].slice(0, 200)}` }
  }
  if (values.some((v) => v === undefined || v === null)) return { broken: "it measured nothing (is the selector right?)" }
  // A busy machine makes a time differ from run to run: within the limit twice is within it.
  if (!COMPARE["=="](...values) && values.every((v) => holds(probe, v))) return { value: values[1], ok: true }
  if (!COMPARE["=="](...values)) return { broken: `it is not steady: ${JSON.stringify(values)}` }
  return { value: values[0], ok: holds(probe, values[0]) }
}

/**
 * Measures the kept fixes side by side. Under load a page may be read too early,
 * so what fails there is measured again alone, twice: only what never holds is lost.
 */
async function lostFixes(browser, kept) {
  const doubtful = []
  const queue = [...kept]
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      for (let x = queue.shift(); x; x = queue.shift()) {
        const out = await runProbe(browser, x.probe)
        if (out.broken || !out.ok) doubtful.push(x)
      }
    })
  )
  const lost = []
  for (const x of doubtful) {
    let out = await runProbe(browser, x.probe)
    if (out.broken || !out.ok) out = await runProbe(browser, x.probe)
    if (out.broken || !out.ok) lost.push([x, out.broken ?? `measures ${JSON.stringify(out.value).slice(0, 400)}, wants ${wish(x.probe)}`])
  }
  return lost
}

/* ── Findings ──────────────────────────────────────────────────────────── */

const flat = (value) => value.replace(/\s+/g, " ").trim().toLowerCase()

function findingProblems(ledger, scope, f) {
  const bad = []
  if (!["bug", "taste"].includes(f.type)) bad.push('type is "bug" (breaks a written rule) or "taste" (everything else)')
  if (!text(f.title, 8)) bad.push("needs a title")
  if (!text(f.problem, 20)) bad.push("needs a problem: what is seen, where, with numbers")
  if (!text(f.owner) || !existsSync(join(ROOT, f.owner))) bad.push("owner is not a file in the repo")
  if (!f.shot || !existsSync(resolve(ROOT, f.shot))) bad.push("shot is not a picture on disk (polish snap)")
  if (f.type === "bug") {
    bad.push(...probeProblems(f.probe))
    if (!text(f.rule?.quote, 15) || !text(f.rule?.file)) bad.push("needs rule.file and rule.quote")
    else if (!/^(VISION\.md$|(docs|\.agents\/skills)\/)/.test(f.rule.file) || !existsSync(join(ROOT, f.rule.file))) bad.push("rule.file is not a rulebook")
    else if (!flat(readFileSync(join(ROOT, f.rule.file), "utf8")).includes(flat(f.rule.quote)))
      bad.push(`rule.quote is not in ${f.rule.file} word for word; with no written rule it is taste`)
  }
  if (f.type === "taste") {
    if (!Array.isArray(f.options) || f.options.length < 2 || !f.options.every((o) => text(o.id) && text(o.label)))
      bad.push("needs two or more options, each with id and label")
    const already = mine(ledger, scope).filter((x) => x.type === "taste" && x.round === ledger.scopes[scope].round && !x.parked).length
    if (already >= MAX_TASTE) bad.push(`this round already has ${MAX_TASTE} taste findings; keep the ones worth the user's time`)
  }
  if (bad.length) return bad

  const twin = ledger.findings.find(
    (x) =>
      !(f.distinctFrom ?? []).includes(x.id) &&
      x.owner === f.owner &&
      (flat(x.title) === flat(f.title) || (f.type === "bug" && x.rule && flat(x.rule.quote) === flat(f.rule.quote)))
  )
  if (twin)
    bad.push(`looks like ${twin.id} (${twin.status}${twin.why ? `: ${twin.why}` : ""}). If it is another defect, add "distinctFrom": ["${twin.id}"]`)
  return bad
}

const line = (f) => `${f.id}  ${f.status.padEnd(9)} ${f.type.padEnd(5)} ${f.title}  (${f.owner})`

/* ── Coverage ──────────────────────────────────────────────────────────── */

function cells(scope) {
  return scope.subjects.flatMap((subject) => [
    ...scope.views.map((look) => ({ subject: subject.id, look })),
    ...subject.states.map((look) => ({ subject: subject.id, look })),
  ])
}
const cellKey = (cell) => `${cell.subject} | ${cell.look}`
const missing = (scope, state) => cells(scope).filter((cell) => !state.seen[cellKey(cell)])

/* ── Commands ──────────────────────────────────────────────────────────── */

const COMMANDS = {
  next: {
    help: "What to do now.",
    run(ledger) {
      say(nextStep(ledger))
    },
  },

  status: {
    help: "Every scope and open finding, and how good the findings were.",
    run(ledger) {
      for (const scope of SCOPES) {
        const state = ledger.scopes[scope.id]
        const list = mine(ledger, scope.id)
        const count = (status) => list.filter((f) => f.status === status).length
        say(`${(state?.status ?? "waiting").padEnd(8)} ${scope.id.padEnd(11)} ${state ? `round ${state.round}, clean ${state.clean}/${CLEAN_ROUNDS}, fixed ${count("fixed")}, rejected ${count("rejected")}, yours ${count("yours")}` : scope.title}`)
      }
      const open = ledger.findings.filter((f) => isOpen(f) || f.status === "yours")
      if (open.length) say("", ...open.map(line))
      const judged = ledger.findings.filter((f) => f.judgedBy)
      if (judged.length) {
        const rejected = judged.filter((f) => f.status === "rejected").length
        say("", `Findings that held up: ${judged.length - rejected} of ${judged.length}. Fixes undone: ${ledger.findings.reduce((n, f) => n + (f.tries?.length ?? 0), 0)}.`)
      }
    },
  },

  start: {
    help: "<scope>  Open a scope (one at a time).",
    run(ledger, [id]) {
      const scope = scopeOf(id)
      needBranch()
      needCleanTree()
      if (ledger.active) refuse(`"${ledger.active}" is still open.`)
      if (ledger.scopes[id]?.status === "clean") say(`"${id}" was clean before; opening it again.`)
      ledger.scopes[id] = { status: "open", round: (ledger.scopes[id]?.round ?? 0) + 1, clean: 0, fixingRounds: 0, seen: {}, touched: false }
      ledger.active = id
      save(ledger)
      say(`Opened "${scope.title}".`, `Rules: ${scope.rules.join(", ")}`, `To see: ${cells(scope).length} looks (polish todo).`)
    },
  },

  todo: {
    help: "[--json]  Looks nobody has covered this round.",
    run(ledger, _, { json }) {
      const state = activeState(ledger)
      const scope = scopeOf(ledger.active)
      const left = missing(scope, state)
      if (json) return say(JSON.stringify(left, null, 2))
      for (const subject of scope.subjects) {
        const looks = left.filter((cell) => cell.subject === subject.id).map((cell) => cell.look)
        if (looks.length) say(`- ${subject.id}  [${subject.routes.join("  ")}]`, `    ${looks.join(", ")}`)
      }
      if (!left.length) say("Everything was seen this round.")
    },
  },

  shoot: {
    help: "Pictures of the scope's pages in all its views, into .polish/shots/.",
    async run(ledger) {
      const state = activeState(ledger)
      const scope = scopeOf(ledger.active)
      const dir = join(DIR, "shots", `${scope.id}-r${state.round}`)
      const routes = [...new Set(scope.subjects.flatMap((subject) => subject.routes))]
      const { names, failed } = await withBrowser((b) => shootAll(b, BASE_URL(), routes, scope.views, dir))
      say(`${names.length - failed.length} pictures in ${relative(ROOT, dir)}/<page>@<view>.png`, ...failed.map((f) => `FAILED ${f}`))
      if (failed.length) process.exitCode = 1
    },
  },

  snap: {
    help: "<route> <view> [--steps JSON] [--name x] [--window]  One picture, after hovering, clicking...",
    async run(ledger, [route, view], { steps, name, window }) {
      if (!route || !VIEWS[view]) refuse(`Usage: snap <route> <view>. Views: ${Object.keys(VIEWS).join(", ")}`)
      const file = join(DIR, "shots", "snaps", `${slug(`/${name ?? `${slug(route)}-${Date.now()}`}`)}@${view}.png`)
      await withBrowser((b) => snap(b, BASE_URL(), { route, view, steps: steps ? JSON.parse(steps) : [], file, full: !window }))
      say(relative(ROOT, file))
    },
  },

  probe: {
    help: "<file.json>  Try a probe: { route, view, steps?, motion?, measure, want: { op, value } }.",
    async run(ledger, [file]) {
      const probe = readJson(file)
      const bad = probeProblems(probe)
      if (bad.length) refuse(bad.join("\n"))
      const out = await withBrowser((b) => runProbe(b, probe))
      say(out.broken ? `Broken: ${out.broken}` : `${JSON.stringify(out.value)}: ${out.ok ? "holds" : "DOES NOT HOLD"} (${wish(probe)})`)
    },
  },

  cover: {
    help: "<file.json>  [{ subject, look, shot, note }]: what a researcher looked at.",
    run(ledger, [file]) {
      const state = activeState(ledger)
      const known = new Set(cells(scopeOf(ledger.active)).map(cellKey))
      const bad = []
      const rows = readJson(file)
      for (const row of rows) {
        const key = cellKey(row)
        if (!known.has(key)) bad.push(`${key}: not in this scope`)
        else if (!row.shot || !existsSync(resolve(ROOT, row.shot))) bad.push(`${key}: no such picture`)
        else if (!text(row.note, 15)) bad.push(`${key}: say in a few words what was checked`)
        else state.seen[key] = { shot: row.shot, note: row.note }
      }
      save(ledger)
      say(`${rows.length - bad.length} recorded, ${missing(scopeOf(ledger.active), state).length} left.`, ...bad.map((b) => `REFUSED ${b}`))
      if (bad.length) process.exitCode = 1
    },
  },

  add: {
    help: "<file.json> --by <agent>  Findings: { type, title, problem, owner, shot, rule+probe | options }.",
    run(ledger, [file], { by }) {
      const state = activeState(ledger)
      if (!by) refuse("Say who found it: --by <agent>")
      let refused = 0
      for (const f of readJson(file)) {
        const bad = findingProblems(ledger, ledger.active, f)
        if (bad.length) {
          refused++
          say(`REFUSED ${f.title ?? "(no title)"}`, ...bad.map((b) => `  - ${b}`))
          continue
        }
        const { type, title, problem, owner, shot, rule, probe, options, distinctFrom } = f
        const finding = { id: `P${String(++ledger.count).padStart(3, "0")}`, scope: ledger.active, round: state.round, status: "new", type, title, problem, owner, shot, rule, probe, options, distinctFrom, by }
        ledger.findings.push(finding)
        say(line(finding))
      }
      save(ledger)
      if (refused) process.exitCode = 1
    },
  },

  judge: {
    help: "<id> confirm|reject --by <agent> --why <text>  The skeptic's answer. Confirming a bug runs its probe.",
    async run(ledger, [id, verdict], { by, why }) {
      const f = find(ledger, id)
      if (!["confirm", "reject"].includes(verdict)) refuse("Say confirm or reject.")
      // Better evidence may come late: what is not fixed yet can still be taken back.
      if (f.status !== "new" && !(f.status === "confirmed" && verdict === "reject")) refuse(`${id} is already ${f.status}.`)
      if (!by || by === f.by) refuse("Someone other than the finder judges: --by <agent>")
      if (!text(why, 15)) refuse("Give the reason: --why")
      if (verdict === "confirm" && f.type === "bug") {
        const out = await withBrowser((b) => runProbe(b, f.probe))
        if (out.broken) refuse(`Not confirmed: the probe is broken, ${out.broken}`)
        if (out.ok) refuse(`Not confirmed: the probe measures ${JSON.stringify(out.value)}, which is right. Reject it.`)
        f.before = out.value
      }
      f.status = verdict === "reject" ? "rejected" : f.type === "taste" ? "yours" : "confirmed"
      f.judgedBy = by
      f.why = why
      update((now) => Object.assign(find(now, id), f))
      say(line(f))
    },
  },

  settle: {
    help: '<id> --pick <option|leave> --vision "<line of VISION.md>" --why <text> --by <agent>  Or: --ask --why <text>, to leave it to the user.',
    run(ledger, [id], { pick, vision, why, by, ask }) {
      const f = find(ledger, id)
      // A decided option that was tried and undone may be decided again.
      const undone = f.type === "taste" && f.status === "confirmed" && f.tries?.length
      if (f.status !== "yours" && !undone) refuse(`${id} is ${f.status}, not an open question.`)
      if (!text(why, 15)) refuse("Give the reason: --why")
      if (ask) f.forUser = why
      else {
        const known = [...f.options.map((o) => o.id), "leave"]
        if (!known.includes(pick)) refuse(`--pick one of: ${known.join(", ")}`)
        if (!by) refuse("Say who decided: --by <agent>")
        if (!text(vision, 15) || !flat(readFileSync(join(ROOT, "VISION.md"), "utf8")).includes(flat(vision)))
          refuse("--vision is not in VISION.md word for word. If it is silent on this, use --ask.")
        const decided = { by, pick, vision, why }
        if (pick === "leave") Object.assign(f, { status: "rejected", why: `Left as it is: ${why}`, decided })
        else Object.assign(f, { status: "confirmed", picks: [pick], comment: why, decided })
      }
      save(ledger)
      say(line(f))
    },
  },

  base: {
    help: "Pictures of every page as committed, to compare fixes with. Taken twice, to learn what moves by itself.",
    async run() {
      needCleanTree()
      takeTurn()
      const at = head()
      const routes = await allRoutes()
      const again = join(DIR, "base-again")
      rmSync(BASE_SHOTS, { recursive: true, force: true })
      const result = await withBrowser(async (b) => {
        const first = await shootAll(b, BASE_URL(), routes, GUARD_VIEWS, BASE_SHOTS)
        const second = await shootAll(b, BASE_URL(), routes, GUARD_VIEWS, again)
        const failed = [...first.failed, ...second.failed]
        return { failed, noise: failed.length ? {} : await compare(b, first.names, BASE_SHOTS, again) }
      })
      rmSync(again, { recursive: true, force: true })
      if (result.failed.length) refuse(`Pages that would not load:\n  ${result.failed.join("\n  ")}`)
      const restless = Object.entries(result.noise).filter(([, n]) => n > 0)
      update((now) => {
        now.base = { head: at, noise: Object.fromEntries(restless) }
      })
      say(`${Object.keys(result.noise).length} pictures.`, ...restless.map(([name, n]) => `moves by itself: ${name} (${n} px)`))
    },
  },

  fix: {
    help: '<id> --reach "/demo/items,/components/*"  Begin a fix; reach = the pages it may change.',
    run(ledger, [id], { reach }) {
      const f = find(ledger, id)
      needBranch()
      const busy = ledger.findings.find((x) => x.status === "fixing")
      if (busy && busy.id !== id) refuse(`${busy.id} is being fixed. One at a time.`)
      if (!["confirmed", "fixing"].includes(f.status)) refuse(`${id} is ${f.status}, not confirmed.`)
      if (!busy) needCleanTree()
      // The loop's own files draw nothing.
      const drawn = ledger.base
        ? git("diff", "--name-only", ledger.base.head, "HEAD", "--", ".", ":(exclude)scripts/polish*", ":(exclude).agents", ":(exclude)*.md", ":(exclude)e2e", ":(exclude)tests")
        : "none"
      if (drawn) refuse("The pictures are of another commit. Run: polish base")
      const list = (reach ?? "").split(",").map((r) => r.trim()).filter(Boolean)
      if (!list.length) refuse('Name the pages it may change: --reach (npm run kit:map -- <owner> lists them), or "*"')
      if (list.includes("*") && !WIDE_OWNERS.some((re) => re.test(f.owner))) refuse(`"*" is only for tokens and the shell; ${f.owner} reaches fewer pages (npm run kit:map -- ${f.owner})`)
      f.status = "fixing"
      f.reach = list
      f.checked = null
      save(ledger)
      say(`Fixing ${id}: ${f.title}`, f.rule ? `Rule: ${f.rule.quote}` : `${f.decided ? "Decided from VISION.md" : "The user picked"}: ${f.picks.map((p) => f.options.find((o) => o.id === p)?.label ?? p).join(", ")}${f.comment ? `. "${f.comment}"` : ""}`)
    },
  },

  reprobe: {
    help: "<file.json> --by <agent> --why <text>  Replace a probe that cannot pass. It has to fail with the fix set aside.",
    async run(ledger, [file], { by, why }) {
      const f = ledger.findings.find((x) => x.status === "fixing" && x.probe) ?? refuse("No bug is being fixed.")
      const probe = readJson(file)
      const bad = probeProblems(probe)
      if (bad.length) refuse(bad.join("\n"))
      if (!by || !text(why, 15)) refuse("Say who and why: --by, --why")
      if (!changedFiles().length) refuse("There is no fix to set aside.")
      takeTurn()
      const settle = () => new Promise((done) => setTimeout(done, 5000))
      git("stash", "push", "-q", "--include-untracked", "--", ".", ...OUTSIDE, ...(probe.test ? [`:!${probe.test.file}`] : []))
      let before
      try {
        await settle()
        before = await withBrowser((b) => runProbe(b, probe))
      } finally {
        git("stash", "pop", "-q")
        await settle()
      }
      if (before.broken) refuse(`The new probe is broken: ${before.broken}`)
      if (before.ok) refuse("The new probe already holds without the fix, so it proves nothing.")
      update((now) => Object.assign(find(now, f.id), { probe, before: before.value, checked: null, reprobed: { by, why, was: f.probe } }))
      say(`Without the fix it measures ${JSON.stringify(before.value)}. Run: polish check`)
    },
  },

  recheck: {
    help: "Measures every kept fix again, after a merge for example. Changes nothing.",
    async run(ledger) {
      const kept = ledger.findings.filter((x) => x.probe && x.status === "fixed")
      const lost = (await withBrowser((b) => lostFixes(b, kept))).map(([x, how]) => `${x.id} ${x.title}\n    ${how}`)
      say(lost.length ? `${lost.length} of ${kept.length} no longer hold at ${BASE_URL()}:\n${lost.sort().join("\n")}` : `All ${kept.length} kept fixes with a probe still hold at ${BASE_URL()}.`)
    },
  },

  overrule: {
    help: "<id> <file.json> --by <agent> --vision <words> --why <text>  A later decision in VISION.md changed what a kept fix is measured by: replace its probe with one that holds now.",
    async run(ledger, [id, file], { by, vision, why }) {
      const f = find(ledger, id)
      if (f.status !== "fixed" || !f.probe) refuse(`${id} is not a kept fix with a probe.`)
      const probe = readJson(file)
      const bad = probeProblems(probe)
      if (bad.length) refuse(bad.join("\n"))
      if (!by || !text(why, 15)) refuse("Say who and why: --by, --why")
      const flat = (words) => words.replace(/\s+/g, " ")
      if (!text(vision, 15) || !flat(readFileSync(join(ROOT, "VISION.md"), "utf8")).includes(flat(vision))) refuse("--vision is not in VISION.md word for word.")
      const out = await withBrowser((b) => runProbe(b, probe))
      if (out.broken || !out.ok) refuse(`The new probe does not hold: ${out.broken ?? JSON.stringify(out.value)}`)
      update((now) => Object.assign(find(now, id), { probe, overruled: [...(f.overruled ?? []), { by, vision, why, was: f.probe }] }))
      say(`${id} is now measured by the newer rule.`)
    },
  },

  check: {
    help: "Does the fix hold, did an older one break, and which pages changed?",
    async run(ledger) {
      const f = ledger.findings.find((x) => x.status === "fixing") ?? refuse("Nothing is being fixed.")
      const files = changedFiles()
      if (!files.length) refuse("Nothing was changed yet.")
      takeTurn()
      const problems = []
      const runTool = (label, command, args) => {
        try {
          execFileSync(command, args, { cwd: ROOT, encoding: "utf8", stdio: "pipe" })
        } catch (error) {
          problems.push(`${label}:\n${`${error.stdout}${error.stderr}`.trim().split("\n").slice(0, 15).join("\n")}`)
        }
      }
      runTool("manifest", "node", ["scripts/ashy.mjs", "manifest"])
      runTool("types", "npx", ["tsc", "--noEmit"])
      const code = files.filter((file) => /\.(tsx?|mjs)$/.test(file) && existsSync(join(ROOT, file)))
      if (code.length) runTool("lint", "npx", ["eslint", ...code])
      if (files.some((file) => /palette|themes\.css/.test(file))) runTool("palette", "node", ["scripts/palette.mjs", "check"])

      await withBrowser(async (b) => {
        if (f.probe) {
          const out = await runProbe(b, f.probe)
          if (out.broken || !out.ok) problems.push(`Not fixed: ${out.broken ?? `measures ${JSON.stringify(out.value)}, wants ${wish(f.probe)}`}`)
          else f.after = out.value
        }
        for (const [x, how] of await lostFixes(b, ledger.findings.filter((y) => y.probe && y !== f && y.status === "fixed"))) problems.push(`Broke ${x.id} (${x.title}): ${how}`)
        if (problems.length) return
        const diffs = join(DIR, "diff")
        for (const dir of [AFTER_SHOTS, diffs]) rmSync(dir, { recursive: true, force: true })
        const { names, failed } = await shootAll(b, BASE_URL(), await allRoutes(), GUARD_VIEWS, AFTER_SHOTS)
        problems.push(...failed.map((x) => `Will not load: ${x}`))
        const pixels = await compare(b, names, BASE_SHOTS, AFTER_SHOTS, diffs)
        const isChanged = (name) => pixels[name] > 40 + 3 * (ledger.base.noise[name] ?? 0)
        const inReach = (name) =>
          f.reach.some((r) => (r === "*" ? true : r.endsWith("*") ? name.startsWith(slug(r.slice(0, -1) || "/")) : name.startsWith(`${slug(r)}@`)))
        // Live figures move by themselves: a page nobody named gets two more
        // looks, and counts only when it differs every time.
        for (let look = 0; look < 2; look++) {
          const doubtful = names.filter((name) => isChanged(name) && !inReach(name))
          if (!doubtful.length) break
          for (const name of doubtful) {
            const [page, view] = name.split("@")
            const route = (await allRoutes()).find((r) => slug(r) === page)
            await shootAll(b, BASE_URL(), [route], [view], AFTER_SHOTS)
          }
          Object.assign(pixels, await compare(b, doubtful, BASE_SHOTS, AFTER_SHOTS, diffs))
        }
        const changed = names.filter(isChanged)
        f.changed = changed
        // Too little to count, but a thin line is real: say it.
        const slight = names.filter((name) => !isChanged(name) && pixels[name] > (ledger.base.noise[name] ?? 0))
        if (slight.length) say(`Slightly: ${slight.map((name) => `${name} (${pixels[name]} px)`).join(", ")}`)
        const surprise = changed.filter((name) => !inReach(name))
        if (surprise.length) problems.push(`Pages that were not named in reach changed:\n  ${surprise.join("\n  ")}`)
        say(`Changed: ${changed.length} of ${names.length} pictures${changed.length ? ` (.polish/base, .polish/after, .polish/diff)\n  ${changed.join("\n  ")}` : ""}`)
      })
      f.checked = problems.length ? null : treeHash()
      update((now) => Object.assign(find(now, f.id), { checked: f.checked, changed: f.changed, after: f.after }))
      if (problems.length) refuse(`NOT OK\n${problems.join("\n")}`)
      say("OK. Look at the changed pictures, then: polish keep or polish drop.")
    },
  },

  keep: {
    help: '--by <agent> --looked <what the pictures show> [--trailer "Co-Authored-By: ..."]  Commit the checked fix.',
    run(ledger, _, { by, looked, trailer }) {
      const f = ledger.findings.find((x) => x.status === "fixing") ?? refuse("Nothing is being fixed.")
      needBranch()
      if (f.checked !== treeHash()) refuse("The files changed since the last good check. Run: polish check")
      if (!by || !text(looked, 30)) refuse("Say who compared the pictures and what they show: --by, --looked")
      if (f.type === "taste" && !changedFiles().some((file) => /^(docs|\.agents\/skills)\//.test(file)))
        refuse("This was a decision, so write it down as a rule in docs/ (or the skill) in the same change. Otherwise it gets asked again.")
      git("add", "-A", "--", ".", ...OUTSIDE)
      const message = [`fix(polish): ${f.title}`, "", f.problem, "", `Polish finding ${f.id}.${f.probe ? ` Measured ${JSON.stringify(f.before)}, now ${JSON.stringify(f.after)}.` : ""}`]
      if (trailer) message.push("", trailer)
      execFileSync("git", ["commit", "-q", "-F", "-"], { cwd: ROOT, input: message.join("\n") })
      Object.assign(f, { status: "fixed", commit: head(), keptBy: by, looked, checked: null })
      rmSync(BASE_SHOTS, { recursive: true, force: true })
      cpSync(AFTER_SHOTS, BASE_SHOTS, { recursive: true })
      ledger.base.head = f.commit
      const state = ledger.scopes[f.scope]
      if (state?.status === "open") state.touched = true
      save(ledger)
      say(line(f), f.commit.slice(0, 9))
    },
  },

  same: {
    help: "<fixed id> --by <agent>  The bug being fixed is gone since another fix: its own probe has to say so.",
    async run(ledger, [id], { by }) {
      const f = ledger.findings.find((x) => x.status === "fixing" && x.probe) ?? refuse("No bug is being fixed.")
      const other = find(ledger, id)
      if (other.status !== "fixed") refuse(`${id} is ${other.status}, not fixed.`)
      if (!by) refuse("Say who: --by <agent>")
      needCleanTree()
      const out = await withBrowser((b) => runProbe(b, f.probe))
      if (out.broken || !out.ok) refuse(`Not gone: ${out.broken ?? `measures ${JSON.stringify(out.value)}`}`)
      const done = { status: "fixed", commit: other.commit, keptBy: by, looked: `Fixed with ${id}`, after: out.value }
      update((now) => Object.assign(find(now, f.id), done))
      say(line({ ...f, ...done }))
    },
  },
  drop: {
    help: "--why <text>  Undo the fix being made (a patch is kept in .polish/dropped/).",
    run(ledger, _, { why }) {
      const f = ledger.findings.find((x) => x.status === "fixing") ?? refuse("Nothing is being fixed.")
      if (!text(why, 15)) refuse("Say what went wrong: --why")
      f.tries = [...(f.tries ?? []), why]
      if (changedFiles().length) {
        git("add", "-A", "--", ".", ...OUTSIDE)
        const patch = join(DIR, "dropped", `${f.id}-${f.tries.length}.patch`)
        mkdirSync(dirname(patch), { recursive: true })
        writeFileSync(patch, git("diff", "--cached", "--binary", "HEAD", "--", ".", ...OUTSIDE) + "\n")
        git("restore", "--source=HEAD", "--staged", "--worktree", "--", ".", ...OUTSIDE)
      }
      f.checked = null
      if (f.tries.length >= MAX_TRIES) {
        f.status = "yours"
        f.parked = true
        f.options = [
          { id: "again", label: "Try again", detail: "Say in the comment what the fix should do." },
          { id: "leave", label: "Leave it as it is" },
        ]
      } else f.status = "confirmed"
      save(ledger)
      say(line(f))
    },
  },

  studio: {
    help: "Put the open questions on /studio.",
    run(ledger) {
      const items = ledger.findings
        .filter((f) => f.status === "yours" && f.forUser)
        .map(({ id, title, problem, options, tries, probe, scope, parked, forUser }) => ({
          id,
          title,
          scope: scopeOf(scope).title,
          problem: `${problem}${parked ? ` Two fixes were undone: ${tries.join("; ")}` : ""} Why this is yours: ${forUser}`,
          route: probe?.route,
          options,
        }))
      if (!items.length) {
        execFileSync("node", ["scripts/studio.mjs", "reset"], { cwd: ROOT })
        return say("No open questions. /studio is empty.")
      }
      const before = existsSync(join(STUDIO, "specimens.tsx"))
      writeFileSync(join(STUDIO, "questions.json"), JSON.stringify(items, null, 2) + "\n")
      if (!before) writeFileSync(join(STUDIO, "specimens.tsx"), SPECIMENS)
      writeFileSync(join(STUDIO, "page.tsx"), STUDIO_PAGE)
      say(`${items.length} questions on /studio.`, "Show each option in app/studio/specimens.tsx, built from the real components:", ...items.flatMap((i) => i.options.map((o) => `  "${i.id}.${o.id}"  ${o.label}`)))
    },
  },

  decide: {
    help: "<file.json>  The user's answers, as copied from /studio: [{ id, picks, comment }].",
    run(ledger, [file]) {
      for (const { id, picks = [], comment = "" } of readJson(file)) {
        const f = find(ledger, id)
        if (f.status !== "yours" || !picks.length) {
          say(`${id}: skipped (${f.status === "yours" ? "no pick" : f.status})`)
          continue
        }
        const known = [...f.options.map((o) => o.id), "leave"]
        if (!picks.every((pick) => known.includes(pick))) refuse(`${id}: unknown pick ${picks.join(", ")}`)
        if (picks.includes("leave")) Object.assign(f, { status: "rejected", why: `The user: leave it. ${comment}`.trim() })
        else Object.assign(f, { status: "confirmed", picks, comment, tries: [] })
        say(line(f))
      }
      save(ledger)
      COMMANDS.studio.run(ledger)
    },
  },

  finish: {
    help: "End the round: everything seen, nothing open.",
    run(ledger) {
      const state = activeState(ledger)
      const scope = scopeOf(ledger.active)
      const left = missing(scope, state)
      const open = mine(ledger).filter(isOpen)
      if (left.length) refuse(`${left.length} looks were not covered (polish todo).`)
      if (open.length) refuse(`Still open:\n  ${open.map(line).join("\n  ")}`)
      if (state.touched) {
        state.clean = 0
        state.fixingRounds++
      } else state.clean++
      if (state.clean >= CLEAN_ROUNDS) state.status = "clean"
      else if (state.fixingRounds >= MAX_FIXING_ROUNDS) state.status = "stuck"
      if (state.status !== "open") ledger.active = null
      else Object.assign(state, { round: state.round + 1, seen: {}, touched: false })
      save(ledger)
      say(state.status === "clean" ? `"${scope.title}" is clean.` : state.status === "stuck" ? `"${scope.title}" still had bugs after ${MAX_FIXING_ROUNDS} rounds of fixes. Tell the user what keeps coming back.` : `Round ${state.round} of "${scope.title}".`)
      say(nextStep(ledger))
    },
  },

  help: {
    help: "This list.",
    run() {
      for (const [name, command] of Object.entries(COMMANDS)) say(`  ${name.padEnd(7)} ${command.help}`)
    },
  },
}

function nextStep(ledger) {
  const fixing = ledger.findings.find((f) => f.status === "fixing")
  if (fixing) return `NEXT: finish the fix of ${fixing.id}: ${fixing.checked && fixing.checked === treeHash() ? "compare the pictures, then keep or drop" : "check"}.`
  const fresh = ledger.findings.filter((f) => f.status === "new")
  if (fresh.length) return `NEXT: a skeptic judges ${fresh.map((f) => f.id).join(", ")}.`
  const open = ledger.findings.filter((f) => f.status === "yours" && !f.forUser)
  if (open.length) return `NEXT: settle ${open.map((f) => f.id).join(", ")} from VISION.md (polish settle).`
  const ready = ledger.findings.find((f) => f.status === "confirmed")
  if (ready) return `NEXT: fix ${ready.id}: ${ready.title} (${ready.owner}).`
  const yours = ledger.findings.filter((f) => f.status === "yours").length
  const note = yours ? `\n${yours} questions wait for the user (polish studio).` : ""
  if (ledger.active) {
    const left = missing(scopeOf(ledger.active), ledger.scopes[ledger.active]).length
    return (left ? `NEXT: researchers cover ${left} looks of "${ledger.active}" (polish todo).` : "NEXT: finish the round.") + note
  }
  const waiting = SCOPES.find((scope) => !ledger.scopes[scope.id])
  return (waiting ? `NEXT: start ${waiting.id}.` : "DONE: every scope is clean or with the user.") + note
}

/** e2e/routes.ts is the one list of pages; studio holds the questions, not the kit. */
async function allRoutes() {
  const { ALL_ROUTES } = await import("../e2e/routes.ts")
  return ALL_ROUTES.filter((route) => route !== "/studio")
}

const SPECIMENS = `import type { DecisionSpecimens } from "@/components/studio/decisions"

/** What each option looks like, by "<finding>.<option>", out of the real components. */
export const SPECIMENS: DecisionSpecimens = {}
`

const STUDIO_PAGE = `import { Decisions } from "@/components/studio/decisions"
import { Studio } from "@/components/studio/studio"

import questions from "./questions.json"
import { SPECIMENS } from "./specimens"

/** Written by \`npm run polish -- studio\`; empty again once everything is decided. */
export default function StudioPage() {
  return (
    <Studio title="Polish decisions">
      <Decisions items={questions} specimens={SPECIMENS} />
    </Studio>
  )
}
`

const OPTIONS = Object.fromEntries(
  ["by", "why", "reach", "looked", "trailer", "steps", "name", "pick", "vision"].map((name) => [name, { type: "string" }])
)
try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { ...OPTIONS, json: { type: "boolean" }, window: { type: "boolean" }, ask: { type: "boolean" } },
  })
  const [name = "next", ...rest] = positionals
  const command = COMMANDS[name] ?? refuse(`No command "${name}". Run: polish help`)
  await command.run(load(), rest, values)
} catch (error) {
  console.error(error instanceof Refused ? error.message : error)
  process.exitCode = 1
}
