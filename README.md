# Squawk Logistics Corp — Supply Chain Operations Lab

A browser operations lab for Squawk Logistics Corp. Two stacked 256×192 screens, drawn as pixel art and scaled by whole pixels. The product moving through the chain is SKU RC-100, a 12-inch rubber chicken with a squeaker. Everything else is a normal planning desk.

The chain is Factory → Distributor → Wholesaler → Store. You run the wholesaler for 24 weeks. The other desks order with a realistic over-reaction rule. Customer demand is 4 cases a week, then 8. That single step is enough to make upstream orders swing.

## Play

From the repo root:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080`. ES modules need a web server; opening the file directly will not load the scripts.

Vercel serves the repo as a static site. There is no build step. `vercel.json` only sets cache headers.

## Controls

Keyboard mapping matches a later handheld port:

| Action | Key |
| --- | --- |
| D-pad | Arrow keys |
| A confirm | Z |
| B back / restore last order | X, or Escape |
| X copy the store order | S |
| Y average, or copy point of sale | A |
| L figures page / R pipeline page | Q / W |
| Start pause | Enter |
| Select toggles the desk page, or sound on the title | Shift |

On the order desk, up/down change the quantity by 1 and left/right by 5. L returns to the figures page. R opens the pipeline page (in-transit, arrivals, the cost rates, and recent store orders). Select toggles between those two pages. The desk reference is on the pause menu. A gamepad uses the same actions: south button confirms, east button goes back, west is Y, north is X, shoulders are L/R, and the d-pad or left stick moves. The mouse can activate menus. It is not a touch control panel. The bottom screen is figures only.

## Type

The screens use Desk, an original bitmap face in `js/font.js`. Capitals are 8px, lowercase sits on a 5px x-height with 2px descenders, widths are proportional, and letters are separated by 1px. It is drawn for this project, so no third-party font license applies. `I` has serifs so it is not the hooked stem of `J`, and `5` keeps a flat top so it is not `S`.

## Modules

1. **Bullwhip effect.** You see the store's order, on-hand stock, backlog, and the two weeks already in transit. You do not see end-customer demand.
2. **Information sharing.** The same demand, unlocked after module 1. Point of sale is on the desk. Y copies it into the order. The other desks still cannot see it.
3. Later modules are listed and locked: safety stock and EOQ, lead-time variability, single versus multi-source, kanban versus push.

Each case left on hand costs $1.00 a week. Each case on backlog costs $2.00. An order placed today is filled from the upstream desk's stock and arrives in two weeks. Unfilled demand stays on backlog and still takes two weeks once it ships. The factory starts production for its whole order; that production also takes two weeks. There is no capacity limit on starting production.

The grade is your desk's cost only. The debrief also shows the chain cost and a chart of every stage's orders against end demand.

Progress is stored in `localStorage` under `slc-ops-lab-v1`: modules cleared, best cost, and the sound toggle. A save still sitting under the previous key `hw-ops-lab-v1` is copied across on the next load.

## What the chart is showing

The other desks forecast with exponential smoothing, aim at a fixed on-hand target, and only partly count goods already on order. A jump in the order they receive makes them pad. Because your supplier does the same thing with your order, a small change in store demand becomes a larger swing at the factory.

The debrief states the same point in three sentences: what the bullwhip effect is, what this run's peaks were, and the usual remedies. Share end-customer demand, keep order changes small, and shorten the two-week lead time.

## Architecture

```
input.js  →  game.js  →  sim.js
                │          rng.js
                ├─ save.js
                ├─ audio.js
                └─ render.js → font.js, palette.js, layout.js
```

`js/sim.js` is the whole weekly model. It does not read the clock, the DOM, or the canvas. `commitOrder(state, qty)` returns the next state. Costs are integer cents. Forecasts are milli-cases. The same orders always produce the same history. `js/rng.js` is mulberry32; the teaching demand is a fixed step, and the seed is stored so a later stochastic module can stay deterministic.

`js/game.js` is the screen flow: title, briefing, the weekly decision, the short posting animation, and the debrief. `js/render.js` only paints. Frame rate does not change the simulation. A week advances when the order is confirmed.

## Tests

```bash
node --test tests/sim.test.js
```

`tests/browser.mjs` drives the page in headless Chrome (title, a live week, and the debrief chart, at a desktop window and a phone window). It expects `puppeteer-core` and Chrome.

## Handheld port

The web build is the game. The port can reuse the simulation as a C translation:

- One function opens the week (receipts, store order, wholesaler fill) and one function commits the integer order.
- State is plain structs: inventory, backlog, a two-slot pipeline, on-order, forecast in milli-cases, and cumulative cents.
- Mulberry32 ports as a `uint32` update. The test vector for seed 1 is the first two floats in `tests/sim.test.js`.
- Draw into two 256×192 framebuffers with nearest-neighbor scaling. The palette is the set in `js/palette.js`.
- Input is the button set above. The bottom screen stays a figures display.
- The save struct is the `localStorage` object: cleared flags, best cost, sound.

No other port scaffolding is included. Rendering and input stay on the web side so the desk can be tuned without dragging a second codebase along.
