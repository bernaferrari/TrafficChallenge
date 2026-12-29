import { execFileSync } from "node:child_process"
import { readFileSync, readdirSync } from "node:fs"
import { dirname, join } from "node:path"

const read = (path) => readFileSync(path, "utf8").trim()
function* browserNotices() {
  // Include the runtime dependency closure, fonts and the generated Tailwind CSS.
  const { packages } = JSON.parse(read("package-lock.json"))
  for (const [dir, pkg] of Object.entries(packages)) {
    if (!dir || (pkg.dev && dir !== "node_modules/tailwindcss")) continue
    const files = readdirSync(dir).filter((f) => /^(license|notice)(\.md|\.txt)?$/i.test(f))
    if (!files.length) throw new Error("Missing license for " + dir)
    yield [
      dir.split("node_modules/").pop() + " " + pkg.version,
      ...files.map((f) => read(join(dir, f))),
    ]
  }
}

function* wasmNotices() {
  const { packages, resolve } = JSON.parse(
    execFileSync(
      "cargo",
      [
        "metadata",
        "--locked",
        "--format-version=1",
        "--filter-platform=wasm32-unknown-unknown",
        "--features=demo",
        "--manifest-path=../Cargo.toml",
      ],
      { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
    ),
  )
  const graph = new Map(resolve.nodes.map((node) => [node.id, node.deps]))
  const shipped = new Set([resolve.root])
  for (const id of shipped) {
    for (const dep of graph.get(id)) {
      if (dep.dep_kinds.some((edge) => edge.kind === null)) shipped.add(dep.pkg)
    }
  }
  for (const pkg of packages) {
    if (pkg.id === resolve.root || !shipped.has(pkg.id)) continue
    const dir = dirname(pkg.manifest_path)
    // All current demo crates offer MIT. Require a review if the choices change.
    if (!pkg.license?.includes("MIT")) throw new Error("Review license for " + pkg.name)
    const files = readdirSync(dir).filter((f) => f === "LICENSE-UNICODE" || f === "NOTICE")
    yield [
      pkg.name + " " + pkg.version,
      read(join(dir, "LICENSE-MIT")),
      ...files.map((f) => read(join(dir, f))),
    ]
  }
}

export function notices() {
  const entries = [
    ["Traffic Challenge", read("../LICENSE")],
    ["shadcn/ui", read("NOTICE.txt")],
    ...browserNotices(),
    ...wasmNotices(),
  ]
  return entries.map(([name, ...texts]) => [name, ...texts].join("\n\n")).join("\n\n") + "\n"
}
