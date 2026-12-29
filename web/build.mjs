import { notices } from "./notices.mjs"
import { build } from "esbuild"
import { execFileSync } from "node:child_process"
import { copyFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs"

rmSync("dist/site", { recursive: true, force: true })
mkdirSync("dist/site", { recursive: true })
execFileSync(process.execPath, ["brand.mjs", "dist/site"], { stdio: "inherit" })
// Isolate this browser build from any concurrent Wasm contestant builds.
execFileSync(
  "cargo",
  [
    "build",
    "--locked",
    "--release",
    "--lib",
    "--manifest-path",
    "../Cargo.toml",
    "--target",
    "wasm32-unknown-unknown",
    "--features",
    "demo",
    "--target-dir",
    "dist/rust",
  ],
  { stdio: "inherit" },
)
copyFileSync("dist/rust/wasm32-unknown-unknown/release/traffic_challenge.wasm", "dist/demo.wasm")
for (const asset of ["mark.svg", "intersection.webp"])
  copyFileSync("public/" + asset, "dist/site/" + asset)
execFileSync("tailwindcss", ["-i", "src/styles.css", "-o", "dist/generated.css", "--minify"], {
  stdio: "inherit",
})
const common = {
  bundle: true,
  loader: { ".wasm": "binary" },
  minify: true,
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
}
await Promise.all([
  build({
    ...common,
    entryPoints: ["src/replay-controls.tsx"],
    format: "iife",
    outfile: "dist/site/replay-controls.js",
  }),
  build({
    ...common,
    entryPoints: ["src/client.tsx"],
    format: "iife",
    outfile: "dist/site/app.js",
  }),
  build({
    ...common,
    platform: "node",
    entryPoints: ["src/render.tsx"],
    outfile: "dist/render.cjs",
    packages: "external",
  }),
  build({
    ...common,
    platform: "node",
    format: "esm",
    entryPoints: [
      "src/live/engine.test.ts",
      "src/live/motion.test.ts",
      "src/leaderboard/leaderboard.test.ts",
    ],
    outdir: "dist",
    entryNames: "[name]",
    outExtension: { ".js": ".mjs" },
  }),
  build({
    ...common,
    entryPoints: ["dist/generated.css"],
    loader: { ".woff2": "dataurl" },
    outfile: "dist/site/styles.css",
  }),
])
for (const suite of ["leaderboard", "motion", "engine"])
  execFileSync(process.execPath, ["dist/" + suite + ".test.mjs"], { stdio: "inherit" })
writeFileSync("dist/site/licenses.txt", notices())
