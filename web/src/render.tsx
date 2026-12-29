import { readFileSync } from "node:fs"
import { renderToString } from "react-dom/server"
import { App } from "./App"
import type { Release } from "./model"

const data: Release = JSON.parse(readFileSync(0, "utf8"))
const html = renderToString(<App release={data} />)
process.stdout.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Traffic Challenge — RTS Pathfinding Benchmark</title>
<link rel="stylesheet" href="./styles.css">
<script src="./app.js" defer></script>
</head>
<body>
<div id="root">${html}</div>
<script id="release" type="application/json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>
</body>
</html>`)
