# Design a movement test

Start with [detour.json](detour.json). Two cars approach a divider from opposite sides. The upper route is muddy. A gap opens after three seconds, then the eastbound car gets a new destination at five seconds. Can your planner take the shortcut?

```sh
mkdir -p runs
cargo run --release --locked -- --trace detour.json --replay runs/detour.replay.html
python3 scripts/bench.py build runs/starter.wasm
cargo run --release --locked --features judge -- --trace detour.json --wasm runs/starter.wasm --json
```

Open the replay in a browser. Try changing the opening tick from 90 to 210 in a copy of the file. Run both planners on identical input for each experiment. Custom tests keep their own layout and actor order and stay out of the public standings.

## Write a trace

Use schema `traffic-trace-1` at 30 Hz. The origin is the top left. X points right and Y points down. Positions, half-extents and cell size use world units. Speeds and accelerations are per second and per second squared. Heading starts at zero facing right and increases clockwise in radians. Turn rate uses radians per second.

- Set the grid width and height in cells. Number cells from zero using `row * width + column`. List the initially solid cells in `blocked`.
- Each entry in `changes` contains a tick, a solid flag and a list of cells. Entries in `surface` use a surface name in place of the flag. Choose `Firm`, `Mud` or `Exposed`.
- Give each unit a numeric key, a kind and a group. Units of the same kind share a movement profile. Use `spawn` and optional `remove` ticks for arrivals and departures. Units with different lifetimes form separate cohorts. Retired units drop out of the final arrival count.
- List orders in increasing tick order. Each entry pairs the dispatch tick with an [x, y] destination. The planner sees each order only when it takes effect. The simulator computes the resulting motion.

The importer accepts up to 10,000 actors, 54,000 ticks, 1,024 cells per axis and 32 MiB per file. Keep private inputs and replays under `runs/`. Only share inputs you have the right to distribute.
