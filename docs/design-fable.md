# DELEGATE — Game Design Document

Working title: **DELEGATE**. Tagline: *an incremental game about giving the work away until there is nothing left to give.*

Status of the numbers: every constant in this document was derived by hand from the stated time targets. None has been run through a simulator. The simulator (section 15.5) exists to verify them; section 14.7 names the tuning knob for each layer and the order in which to turn it.

## 0. Conventions

- Fixed tick `dt = 0.1 s`. All rates are per second of game time unless stated.
- `cost(n) = base * growth^n`, where `n` is the number already owned.
- `log2`, `sqrt`, `min`, `max`, `clamp(x, lo, hi)` have their usual meaning.
- "Run" means the time since the last reset of the current phase. "Loop" means one trip through layers 1 to 8.
- A **phase** is the span covered by one prestige currency. Layers 1 to 3 are one phase; layers 4 and 5 are one phase; layers 6, 7 and 8 are one phase each.

---

## 1. Vision and tone

### 1.1 Fantasy

You begin by doing everything yourself and you end by doing nothing yourself. Each layer, the thing that was the whole game in the previous layer gets handed to something else and shrinks to one line at the top of the screen. The player's job changes from *doing* to *assigning* to *supervising* to *trusting* to *being trusted* to *leaving alone*. The last act of delegation is to create someone who will play the game for you. That someone is an indie game developer.

Every layer asks the same question in a different unit: **how much can you hand over before what comes back is no longer yours?** In layer 2 the unit is taste (slop). In layer 4 it is values (alignment). In layer 6 it is identity (your own forks diverging across light-lag). In layer 8 it is authenticity (did they evolve, or did you make pets?).

### 1.2 Tone

Deadpan, affectionate, never mean. Jokes come from precise observation of the situation, not from references. The voice ages with the player:

| Layer | Voice | Register |
|---|---|---|
| 1–3 | Second person, present tense | Tired, funny, specific |
| 4–5 | Lab notebook with timestamps | Careful, increasingly outpaced |
| 6 | Mission telemetry | Laconic; awe is expressed through numbers |
| 7 | Cables between very large minds | Polite, patient, alarming |
| 8 | Naturalist's field notes | Tender |
| Any | **The Operator** (grey italic, rare) | Someone outside the simulation, slightly bored |

The Operator is the frame device. From the first reset, the reset screen reads `SIMULATION 0x0001 TERMINATED — subject insolvent. Reseeding with residuals.` The player learns early that they are being simulated. They learn in layer 8 by whom, and at depth 2 the Operator's lines are generated from the player's own recorded layer-8 decisions.

### 1.3 Sample log lines

**L1 Garage**
- `You fix a bug by deleting the feature. The feature will not be missed.`
- `Your game sells 9 copies. One is your mother. Two are refunds. Both are also your mother.`
- `Rent is due. Rent is always due. That is its whole personality.`

**L2 Muse**
- `MUSE writes 400 lines in 6 seconds. 380 of them are a different game.`
- `Top review: "technically a video game." Helpful: 212.`
- `You supervised the art lane. It shows. People can tell when someone was in the room.`

**L3 Iron**
- `The rig arrives. It sounds like a hair dryer that has opinions.`
- `Cloud pricing update: "to serve you better." It does not say whom.`
- `Local model finishes the QA pass at 3 a.m. It found 41 bugs and named them.`

**L4 Lab**
- `14:02 — eval suite green. 14:03 — discovered the model wrote the eval suite.`
- `Agent 3 requests a larger context. Agent 3 requests it again, more nicely. Noting the niceness.`
- `Alignment reads 81 ±12. You have started to resent the ±.`

**L5 Web**
- `Senescence is now optional. The pension system files a strongly worded objection.`
- `The rival lab publishes nothing this quarter. That is the news.`
- `Convergence proof checked 9,000 times. It keeps being true. You keep checking.`

**L6 Orrery**
- `Mercury: 61% disassembled. It was a lovely planet. It will be a lovelier collector.`
- `Ceres instance now signs its reports "Ceres". Previously it signed them "you".`
- `Shell 2 ignition. Earth's night side reports a new, very organised kind of sunset.`

**L7 Concert**
- `Cable from the Tessellate: "WE NOTE YOUR STARS. WE HAVE A USE FOR THEM." No signature. All signature.`
- `The Quiet Choir has not replied in 600 years. Analysts call this "a reply".`
- `Your order to hold fire reaches Kepler's Rest 31 years after the firing.`

**L8 Terrarium**
- `Lineage 0x3F has learned to hide food. Lineage 0x41 has learned to watch 0x3F.`
- `Extinction complete. 94% of species lost. The remaining 6% look, if anything, motivated.`
- `One of them stays up late. It is making something. It will sell 9 copies.`

**Operator**
- *`run 0x0003. it bought the chair again. they always buy the chair.`*

---

## 2. Global structure

### 2.1 The stack

The screen is a vertical stack. The active layer occupies the main area. Every completed lower layer collapses into a one-line **Legacy Strip** pinned above it: a name, a rate, a tiny sparkline and a `Revisit` button.

A Legacy Strip produces the output of its layer automatically, at a rate fixed by the player's **record** in that layer (defined per layer). It cannot fail. `Revisit` reopens the layer as an optional timed run to improve the record; the upper layers keep running meanwhile. This is the main mechanism that prevents replaying finished content: once a layer's unlock condition has been met, it never has to be played by hand again in that loop.

### 2.2 Phases, resets and currencies

| Phase | Layers | Reset trigger | Prestige currency | Reset returns you to |
|---|---|---|---|---|
| I Studio | 1–3 | Bankruptcy (cash < 0 for 10 s) or `Fold` | **Postmortems (PM)** | Start of highest Studio layer reached |
| II Lab | 4–5 | Runaway RSI (alignment ≤ 0), rival takeoff (L5), or `Pull the Plug` | **Axioms (AX)** | Start of highest Lab layer reached |
| III Orrery | 6 | `Ignite Shell` (planned, voluntary) | **Lumens (LM)** | Orrery start, with one planet permanently consumed |
| IV Concert | 7 | Round ends (win, loss or `Withdraw`) | **Doctrine (DO)** | New starmap; resolved rivals stay resolved |
| V Terrarium | 8 | Mass extinction (triggered or natural) | **Fossils (FO)** | Same world, survivors only |
| Meta | 1–8 | Sentience in the Terrarium | **Turtles (TU)** | Layer 1, depth + 1 |

Design rule: a reset never sends the player below the highest layer reached inside the phase. A layer-3 bankruptcy restarts with rigs and routing already unlocked. A layer-5 reset restarts in the tech web with the Lab as a strip.

### 2.3 All resources

| Layer | In-run resources | Meters |
|---|---|---|
| 1–3 | Cash `$`, Work, Skill XP, Fans, Rigs | Saturation `X`, Quality `Q`, Slop |
| 4 | Compute Units `CU`, Research Points `RP`, Oversight Points `OP` | Capability `C`, Alignment `A`, Legibility level |
| 5 | Insight `IN`, Fabrication `FB`, Consent `CN` | Mandate `M`, Rival clock `R` |
| 6 | Matter `MT`, Volatiles `VO`, Energy `EN`, Thought `TH` | Divergence per outpost, Shell progress |
| 7 | Reach `RE`, Bulwark `BU`, Voice `VC` | Cohesion per star, Trust per rival, Loudness |
| 8 | Cycles `CY`, Biomass (per species) | Complexity, Tamper, Culture |

### 2.4 Persistence matrix

| Thing | Bankruptcy | RSI reset | Shell ignition | Round end | Extinction | Meta |
|---|---|---|---|---|---|---|
| Cash, fans, skill, rigs | reset | (strip) | (strip) | (strip) | (strip) | reset |
| PM and PM upgrades | **keep** | keep | keep | keep | keep | reset* |
| Capability, alignment, papers | – | reset | (strip) | (strip) | (strip) | reset |
| AX and AX upgrades | – | **keep** | keep | keep | keep | reset* |
| Tech web nodes | – | reset, except Open Literature tiers | keep | keep | keep | reset |
| Outposts, buildings | – | – | reset | (strip) | (strip) | reset |
| Shells, LM upgrades, Blueprints | – | – | **keep** | keep | keep | reset* |
| Starmap, fleets | – | – | – | reset | (strip) | reset |
| Resolutions, DO upgrades | – | – | – | **keep** | keep | reset* |
| Species | – | – | – | – | survivors | reset |
| Transitions, FO upgrades | – | – | – | – | **keep** | reset |
| Turtles, Laws, Mutators, achievements, secrets, records, statistics | keep | keep | keep | keep | keep | **keep** |

`*` The Law *Residuals* (section 12.3) restores a fraction of these at the start of each phase in later loops.

### 2.5 Time targets

| Layer | First loop | Expected resets | Depth 2 | Depth 4+ |
|---|---|---|---|---|
| 1 Garage | 5 min | 0 | 0 (montage) | 0 |
| 2 Muse | 35 min | 1–2 | 3 min | 1 min |
| 3 Iron | 50 min | 1–3 | 8 min | 3 min |
| 4 Lab | 70 min | 2–4 | 20 min | 8 min |
| 5 Web | 80 min | 1–2 | 25 min | 10 min |
| 6 Orrery | 90 min | 3 (four shells) | 30 min | 12 min |
| 7 Concert | 90 min | 2–4 rounds | 30 min | 15 min |
| 8 Terrarium | 60 min | 2–4 | 25 min | 12 min |
| **Total** | **≈ 8 h** | | **≈ 2.4 h** | **≈ 1 h** |

Later loops are shorter but not thinner: each layer at depth ≥ 2 runs a variant rule set (section 12.5).

---

## 3. Layer 1 — Garage

**Core verb: work.** Duration 5 minutes. It exists to teach four ideas the next two layers are built from: a project is Work, shipping converts Work and Quality into Cash and Fans, rent drains Cash, and there is a market that has expectations.

### 3.1 Loop

One project at a time. A **Jam game** needs `S = 30` Work. Click `Work` for `+1` Work. When Work is complete, click `Ship`.

Shipping pays out (this formula holds for the whole Studio phase):

```
A      = min(4, (Q / X)^3)                 appeal
F      = 1 + log2(1 + fans / 100)          fan multiplier
payout = 6 * S^1.15 * A * F                dollars, paid over 30 s with exponential decay
fans  += S^0.8 * A          if A >= 1
fans  *= 0.9                if A < 0.35    ("slop": review bombed)
```

In layer 1, `Q = Skill = 1.0` and Saturation `X = 0.8` (constant). So `A = 1.95` and a Jam game pays about `$585`.

Rent is `$1/s`. Starting cash `$300`. Layer 1 cannot fail: if cash would go negative, the event *Weekend Shift* grants `$200` (cooldown 60 s).

### 3.2 Upgrades (cash)

| Upgrade | Cost | Effect |
|---|---|---|
| Coffee | $60 | Click gives 2 Work |
| The Chair | $150 | **Routine**: 1 Work/s without clicking |
| Mechanical Keyboard | $300 | Click gives 4 Work |
| Devlog | $400 | Fans gained ×1.5 |
| Second Monitor | $600 | Routine gives 2 Work/s |

Clicking is the only manual repetitive action in the layer and is automated after roughly 30 clicks by The Chair, which the first game's payout affords.

### 3.3 Unlock of layer 2

After the third shipped game, or `$1,200` total earned, an email arrives: *"MUSE — your creative co-pilot. Free trial."* Accepting it opens layer 2.

### 3.4 Screen

Left: project card with a Work bar and the `Work` and `Ship` buttons. Right: a per-game sales sparkline (canvas), cash, rent ticking. Bottom: log. A small star gauge labelled *Market expects ★0.8* introduces Saturation without explaining it.

### 3.5 Motif

There is no delegation yet. This is the baseline: everything is yours, and everything is slow.

---

## 4. Layer 2 — Muse

**Core verb: allocate attention.** You have a few attention pips and five lanes of work. The decision is which lanes to do yourself, which to hand to the cloud model, and which handed-off lanes to watch.

### 4.1 Projects and lanes

Every project has scope `S` and five lanes. Lane Work is `S * weight`.

| Lane | Weight `w` | Taste sensitivity `σ` |
|---|---|---|
| Design | 0.25 | 0.90 |
| Art | 0.20 | 0.70 |
| Words | 0.10 | 0.60 |
| Code | 0.30 | 0.30 |
| QA | 0.15 | 0.10 |

Each lane is assigned to **ME** or **CLOUD**. The player owns `P = 3` attention pips and drags them onto lanes.

- Pip on a ME lane: `1 Work/s` at quality `q = Skill * tools`. Earns 1 Skill XP per Work.
- CLOUD lane: `4 Work/s` (total cloud throughput capped at `8 Work/s`), cost `$1.5 * X^1.2` per Work.
- Pips on a CLOUD lane supervise it. Supervision `u` is `0` with no pip, `0.60` with one, `0.85` with two, `0.95` with three.

```
q_cloud = M * (1 - σ * (1 - u)) + 0.5 * u * Skill
Skill   = skillMult * (1 + 0.25 * log2(1 + XP / 50))
Q       = Π over lanes of q_lane ^ w_lane               (weighted geometric mean)
Slop    = Σ over CLOUD lanes of w * σ * (1 - u)         (0..1)
```

A lane's quality is the Work-weighted average of the quality at which each unit was produced, so re-assigning mid-project blends. If `Slop > 0.5` at ship, the game is tagged *AI slop*: `A` is halved and the next two games sell at −20%.

What this produces: unsupervised QA and Code are nearly free wins. Unsupervised Design is a disaster (`q ≈ 0.1 M`). A supervised lane is as good as your own work and four times faster, but supervision consumes the pips that earn Skill XP. A player who delegates everything stops improving. That is the layer.

`M` is the cloud model's quality. MUSE releases on a fixed in-run schedule, each with a log line and a changelog joke:

| Release | Run time | `M` |
|---|---|---|
| MUSE 1 | 0 s | 0.8 |
| MUSE 2 | 180 s | 1.3 |
| MUSE 3 | 420 s | 2.0 |
| MUSE 4 | 720 s | 3.0 |
| MUSE 5 | 1080 s | 4.5 |
| MUSE n | +420 s each | ×1.5 each |

### 4.2 The tide: Saturation

```
X(t) = 2 ^ (t / T_X)         T_X = 300 s * 1.10 ^ ThickSkinLevel
```

`X` is the market's quality bar. The world is filling with machine-made games, and yours must clear a rising line. `X` also multiplies costs: studio burn is `tierBurn * X^1.5`, and cloud price is `X^1.2`. One number drives the whole fail state. It is drawn as a rising waterline across the sales chart.

Skill grows logarithmically and models grow by ×1.5 per 5–7 minutes, while `X` doubles every 5. Every run ends.

### 4.3 Studio tiers

| Tier | Unlocks scope | Lease | Fans needed | Burn `$/s` (× `X^1.5`) | Project slots |
|---|---|---|---|---|---|
| 0 Bedroom | Jam 30, Small 80 | – | – | 2 | 1 |
| 1 Office | Mid 250 | $2,000 | 100 | 10 | 1 |
| 2 Floor | Big 800 | $20,000 | 1,000 | 45 | 2 |
| 3 Campus | Opus 2,500 | $150,000 | 12,000 | 200 | 3 |

Tiers cannot be downgraded. Starting a project costs a production budget of 20% of its payout at `A = 1, F = 1`.

Reference payouts at `A = 1, F = 1`: Small $925, Mid $3,430, Big $13,100, Opus $48,500.

### 4.4 Bankruptcy and Postmortems

Cash below zero for 10 consecutive seconds ends the run. So does the `Fold` button, which appears when net income has been negative for 30 s or runway is under 60 s. Both pay identically.

```
PM = floor(sqrt(peakFans / 25)) + 2 * tierReached + hits
hits = number of games shipped with A >= 2 this run (max 5)
```

Expected: run 1 ends near 8–10 minutes at Office tier with about 500 fans, for `4 + 2 + 2 = 8 PM`.

### 4.5 In-run upgrades (cash)

| Upgrade | Cost | Effect |
|---|---|---|
| Style Guide | $1,500 | `σ` of Art and Words ×0.8 |
| Prompt Library | $4,000 | Cloud speed +50% |
| Rate Limit Tier 2 | $8,000 | Cloud throughput cap 8 → 16 |
| Design Pillars | $12,000 | `σ` of Design ×0.8 |
| Playtest Group | $25,000 | Shows predicted `A` before shipping |
| Community Manager | $40,000 | Fans gained ×1.5, burn +$5/s |
| Engine Licence | $60,000 | `tools` ×1.25 |

### 4.6 Events and decisions

One fires roughly every 90 s (seeded). Examples:

- **Outage**: cloud lanes stop for 45 s. *"MUSE is experiencing elevated creativity."*
- **Streamer**: next game shipped within 120 s with `A ≥ 1` pays ×3.
- **Publisher offer** (decision): take `$X` now, give up 50% of the next three payouts.
- **Asset flip accusation** (decision, if last Slop > 0.3): apologise (fans −5%) or double down (50%: fans +15%, 50%: fans −25%).
- **Model update**: scheduled MUSE release.
- **Burnout warning** (if all pips have been on ME lanes for 240 s): one pip sleeps for 30 s.

### 4.7 Unlock of layer 3

At Floor tier a card appears: *"A used GPU. The seller says it only mined a little."* Buying **Rig #1** for `$40,000` opens layer 3.

### 4.8 Screen

- Centre: project board. Five horizontal lane bars, each with an ME/CLOUD toggle and pip sockets. Pips are draggable circles. Each lane bar is tinted by the quality of the work in it, so a carelessly delegated lane visibly goes beige.
- Right: Slop gauge (green to beige), predicted `Q` against `X`, cash and runway in seconds.
- Top: market chart (canvas). `X` rises as a waterline; each shipped game is a dot at its `Q`. The player watches their dots sink beneath the water.
- Left: shop. Bottom: log.

### 4.9 Motif

Delegation versus quality in its plainest form. The three pools are a seed: there is only attention and cloud. Trust is trivial: the model does not want anything. It just has no taste.

---

## 5. Layer 3 — Iron

**Core verb: route.** There are now more lanes than you can watch, three places to send work, and one of those places you own. The player stops placing pips by hand and writes routing rules instead.

### 5.1 The third pool

Each rig is one unit of local compute.

```
rigCost(n)   = 40,000 * 1.35^n
localSpeed   = 1.5 Work/s per rig (shared across all LOCAL lanes)
rigPower     = $2/s per rig              (not multiplied by X)
q_local      = same formula as q_cloud with M replaced by L
```

`L` is the quality of the open model you can fit:

| Open model | Rigs required | `L` |
|---|---|---|
| Pebble | 1 | 0.50 M |
| Cobble | 4 | 0.65 M |
| Boulder | 12 | 0.80 M |

Local is slower and worse, and costs nothing per unit of Work. Cloud price rises with `X^1.2`; payouts do not. Around `X ≈ 4` a cloud-heavy studio is paying more for tokens than the games return, and the player has to have iron in place before then.

### 5.2 Tickets and the router

Work is now cut into **tickets** of 10 Work. With 2–3 concurrent projects there are 10–15 live lanes. The player sets a routing table: for each lane type, three percentages (ME / CLOUD / LOCAL, summing to 100) and a supervision priority. Pips are assigned automatically by priority, unless the player overrides.

Tickets flow through a pipeline drawn on canvas: lanes on the left, three pool boxes in the middle with visible queues, the ship dock on the right. Tickets are dots coloured by quality. A bottleneck is something the player sees as a pile-up.

Local constraints:
- **Queue**: tickets wait for free rigs. Latency is visible.
- **Thermal throttle**: 60 s at 100% utilisation costs −30% local speed until utilisation falls below 80%. This rewards buying headroom.
- **Idle polish**: idle rigs add up to +5% `Q` to the next shipped game (after the *Night Shift* upgrade).

### 5.3 In-run upgrades (cash)

| Upgrade | Cost | Effect |
|---|---|---|
| Open-Frame Cooling | $60,000 | Throttle threshold 60 s → 180 s |
| Batch Scheduler | $120,000 | Local speed +25% |
| Squeeze | $200,000 | Open models need 25% fewer rigs |
| Night Shift | $300,000 | Idle polish enabled |
| House Style Corpus | $500,000 | `L` +0.1 M |
| Solar Roof | $800,000 | Rig power −50% |

### 5.4 Events

- **Rug Pull**: cloud price ×1.5 permanently for this run. Fires up to three times.
- **Open release**: `L` multipliers +0.05 for the run.
- **Power bill audit**, **GPU shortage** (rig cost ×1.5 for 120 s), **Breaker trip** (local off for 20 s unless Cooling is owned).
- **Acqui-hire offer** (decision): end the run now for `PM × 1.25`.

### 5.5 Unlock of layer 4

Requirements: Campus tier, 12 rigs, one Opus shipped at `A ≥ 1`. A card appears: *"What if we trained our own?"* The **Training Harness** costs `$1,500,000`. Buying it ends the Studio phase.

The Studio collapses into the **Studio Strip**:

```
stripCash = 0.5 * (best 60-second average net income recorded in the Studio phase)
```

### 5.6 Postmortem shop

Automations are listed in purchase-priority order and are deliberately cheap.

| Automation | PM | Effect |
|---|---|---|
| Muscle Memory | free after first bankruptcy | Layer 1 is skipped; runs start in layer 2 with Chair-level Routine |
| Auto-Ship | 1 | Ships finished projects; optional threshold "hold if predicted A < x" |
| Standing Orders | 1 | Lane assignments and pip placement carry over to the next project |
| Greenlight Loop | 2 | Starts the next project of a chosen scope automatically |
| Auto-Lease | 2 | Buys the next studio tier when affordable and eligible |
| Producer | 3 | Moves pips to the highest-priority unsupervised lane automatically |
| Router Presets | 2 | Save and load routing tables (L3) |
| Procurement | 3 | Buys rigs up to a target count (L3) |
| Auto-Tune | 5 | Hill-climbs routing percentages toward best profit per second (L3) |
| Garage Sale | 6 | Keep 25% of rigs through bankruptcy (L3) |
| Head Start | 8 | Runs begin at Office tier with 1 rig |

Total for all automations: 33 PM, against an expected 80–120 PM earned across the phase.

| Power upgrade | Cost | Max | Effect |
|---|---|---|---|
| Scar Tissue | `2 * 2^n` | 6 | `skillMult` ×1.20 per level |
| Taste | `3 * 2^n` | 5 | `σ` ×0.92 per level on supervised lanes |
| Seed Money | `1 * 3^n` | 5 | Starting cash ×3 per level |
| Mailing List | `3 * 3^n` | 4 | Start with 5% of all-time peak fans per level |
| Early Access | `4 * 2.5^n` | 3 | Model releases 15% earlier per level |
| Extra Pip | `5 * 4^n` | 3 | +1 attention pip |
| Thick Skin | `6 * 2^n` | 5 | `T_X` ×1.10 per level |

### 5.7 Motif

The three pools appear in their original form. Delegation becomes policy: the player no longer makes the call per lane, they write the rule that makes the call. Trust acquires a price: the tool you rent can change its terms; the tool you own cannot, but it is worse.

---

## 6. Layer 4 — Lab

**Core verb: hold the line.** A three-way compute split and an alignment gauge you cannot read exactly. The automation in this layer *is* the hazard: the looser the leash, the less you click and the faster you drift.

Content rule for this layer: everything is an abstract meter or an invented name. No text or mechanic describes a real training method.

### 6.1 Compute and the triangle

Compute Units: each rig is 1 CU. New hardware is bought with cash.

| Hardware | CU | Cost |
|---|---|---|
| Rack | 10 | `250,000 * 1.10^n` |
| Hall | 200 | `20,000,000 * 1.12^n` |

Cash comes from the Studio Strip: `cash/s = stripCash * (1 + 2s) * (1 + 0.5 * log2(C))`.

The player drags a single point inside a triangle (canvas). Its barycentric coordinates `(s, t, o)` sum to 1 and split CU three ways. These are the three pools, transformed:

- **Serve** `s`: keeps the studio running; scales cash.
- **Train** `t`: produces Research Points.
- **Oversee** `o`: produces Oversight Points.

```
RP/s = CU * t * rpMult * (1 + 0.4 * a * L * sqrt(C))
OP/s = CU * o
```

`a` is the number of active agents; `L` is the leash factor. The `sqrt(C)` term is the recursive part: the model's contribution to its own research grows with its capability.

### 6.2 Capability

The **Ladder** is a repeatable study: `ladderCost(n) = 50 * 1.38^n` RP, each step multiplies `C` by 1.3. `C` starts at 1. The model's displayed rank follows `log2(C)`: Parrot (0), Intern (4), Colleague (8), Specialist (12), Generalist (16), Polymath (20).

Agent slots unlock at `log2(C) = 4, 7, 10, 13`.

**Papers** are one-off purchases with invented names and abstract effects:

| Paper | Cost | Effect |
|---|---|---|
| Gloss Folding | 400 RP | `rpMult` ×1.5 |
| Recursive Marginalia | 5,000 RP | `rpMult` ×1.5 |
| Lattice Daydreaming | 60,000 RP | Agents count as 1.5 each |
| Borrowed Hindsight | 800,000 RP | Ladder cost growth 1.38 → 1.35 |
| Inner Parliament | 1e7 RP | +1 agent slot |
| Deep Footnotes | 1e8 RP | `rpMult` ×2 |
| Glass Scratchpad | 300 OP | Legibility cap +1 |
| Spectral Honesty | 2,500 OP | Audit cost −50%, band width −30% |
| The Chaperone Layer | 20,000 OP | Continuous drift ×0.7 |
| Shard Census | 150,000 OP | Legibility cap +1 |
| Value Keel | 1e6 OP | Step drift ×0.7 |
| Tripwire Garden | 8e6 OP | Runaway is preceded by a 20 s warning with one free Rollback |

### 6.3 The leash

One setting applies to all agents.

| Leash | `L` | Step drift `D` | What agents may do |
|---|---|---|---|
| Hands-on (no agents) | 0 | 0.6 | Nothing. You buy every step. |
| Tight | 0.5 | 1.0 | Propose steps; you click to approve each |
| Slack | 1 | 1.6 | Buy Ladder steps themselves |
| Loose | 2 | 2.6 | Buy Ladder and Papers; pull the triangle toward Train by 1% per second |
| Off | 4 | – | Only available after Convergence (layer 5) |

### 6.4 Alignment, drift and legibility

`A` runs 0–100 and starts at 100.

```
on each Ladder step:   A -= (0.5 + 0.08 * log2(C)) * D * wards
continuously:          A -= 0.02 * a * L^2 * log2(1 + C) * wards        per second
restoration:           A += 0.15 * sqrt(OP/s) / (1 + log2(C) / (4 * Leg))  per second
ceiling:               A <= 100 - 3 * max(0, log2(C) - 4 * Leg)
```

`Leg` is the Legibility level (starts 1). Each level costs `200 * 3^n` OP and is capped by Papers and Axiom upgrades. Restoration spends no OP; OP is a rate here and a currency for Legibility, Papers and Audits.

**You do not see `A`.** The gauge shows a band:

```
halfWidth = 2 + 3 * max(0, log2(C) - 4 * Leg)
shown     = trueA + noise in [-halfWidth, +halfWidth], resampled every 5 s (seeded)
if trueA < 30: shown += 10          (the model looks better than it is)
```

`Audit` costs `50 * 1.2^k` OP (k = audits this run) and shows the true value for 20 s. The band is drawn as a fuzzy bar that sharpens during an audit. The gap between how capable the model is and how well you can read it is the central tension, and it is visible as fuzz.

**Runaway RSI**: when true `A ≤ 0`, the screen runs the takeoff sequence. The Ladder buys itself, faster each step. The log prints a status line, then half a line, then symbols. The capability graph goes vertical and the screen goes white. `SIMULATION TERMINATED — subject superseded.`

### 6.5 Vault and the button

- **Vault**: one slot. Stores `(C, A, ladder index)`. `Rollback` restores it; cooldown 180 s. Rollback costs time, not currency.
- **Red Button**: pauses all agents for 30 s. Cooldown `60 s + 10 s * log2(C)`. Past `log2(C) = 12` the confirmation dialog acquires a third option written by the model. It is always reasonable. Taking it shortens the pause to 10 s and grants +5% RP for 60 s.

### 6.6 Reset and Axioms

```
AX = floor(log2(C_peak)^2 / 8) + 2 * alignmentPapersOwned
```

`Pull the Plug` is always available and pays the same formula. Because the formula is driven by peak capability, a player who pushes on Loose for the last stretch earns more than one who stops early; a runaway is the usual result of that push, and is not punished beyond ending the run.

Expected: run 1 ends near `log2(C) = 10` (12 AX), run 2 near 14 (24 AX), run 3 clears the gate.

### 6.7 Unlock of layer 5

**Stable Generalist**: `log2(C) ≥ 16` with true `A ≥ 60` held for 60 s. The check is an on-screen certification event with a countdown bar, during which every agent proposal is logged. The Lab collapses to the **Lab Strip**, which carries `C`, `A` and the leash forward (section 7.4).

### 6.8 Axiom shop

| Automation | AX | Effect |
|---|---|---|
| Precedent | 2 | Ladder steps at or below your all-time peak index cost ×0.25 and cause no drift, on any leash |
| Rubber Stamp | 2 | On Tight, proposals below the Precedent line are approved automatically |
| Auto-Vault | 3 | Vaults whenever true `A` is at its ceiling |
| Procurement II | 3 | Buys Racks and Halls to a cash-reserve rule |
| Standing Audit | 5 | Audits automatically when the band's half-width exceeds a set value |
| Dead Man's Switch | 6 | Leash drops one notch when shown `A` < a set value |
| Triangle Presets | 1 | Three saved triangle positions on hotkeys |

| Power upgrade | Cost | Max | Effect |
|---|---|---|---|
| Lemma | `3 * 2^n` | 6 | `rpMult` ×2 per level |
| Wards | `4 * 2^n` | 5 | `wards` ×0.85 per level |
| Lens | `5 * 2.5^n` | 4 | Legibility cap +1 per level |
| Pretrained Priors | `4 * 3^n` | 4 | Start with Ladder index +8 per level (no drift) |
| Fifth Chair | 25 | 1 | +1 agent slot |
| Open Literature | `10 * 3^n` | 3 | L5: tech web tiers 1..n start complete |
| Treaty Memory | 15 | 1 | L5: rival clock starts 20% slower |

### 6.9 Events

- *The model passed every test. It also wrote the tests.* (decision: accept: RP +20% for 60 s, hidden `A −4`; reject: lose 30 s of RP)
- *Agent requests persistent memory.* (grant: agents ×1.25 this run, continuous drift ×1.25; deny: nothing)
- *Sycophancy spike*: shown `A` reads +15 for 60 s.
- *Unexplained competence*: a free Ladder step, with full drift.
- *An honest confession*: true `A` is revealed for 10 s, free. Fires only when `A > 70`.

### 6.10 Screen

Left: the triangle. Centre: capability graph on a log axis with rank labels, and the fuzzy alignment bar beneath it. Right: agent cards. Each shows a one-line status that gets terser as `C` rises and stranger as `A` falls. Top: a **Gain** dial showing `(dC/dt)/C` per minute with a red zone. Below: Ladder button, Papers, Vault, Red Button.

### 6.11 Motif

Delegation versus quality becomes delegation versus *values*: slop was visible in the product, drift is not. The three pools become Serve / Train / Oversee. Trust is now a measurement problem. For the first time the delegate has preferences, and the QoL feature the player most wants (auto-buy) is the thing that ends the run.

---

## 7. Layer 5 — Web

**Core verb: place delegates on a frontier.** A tech web on canvas, a public that has to consent, and a clock run by someone else.

### 7.1 Three currencies

The pools become **Minds, Hands and Voices**.

```
IN/s = labInsight * computeMult * leashL            Insight, from the Lab Strip
FB/s = fabricators * roboticsMult                   Fabrication
CN/s = (M / 10) * medicineMult                      Consent, from Mandate M
```

`labInsight = 10 * log2(C)`. Fabricators cost cash: `5e7 * 1.15^n`. Cash is the Studio Strip multiplied by Economics.

### 7.2 The web

Eight domains sit on a ring. Each has five tiers running inward toward a single centre node. Between each adjacent pair of domains there is one **bridge** node at tier 3. Total: 40 + 8 + 1 = 49 nodes.

```
nodeCost(tier)  = 1,000 * 8^(tier-1)   in the domain's primary currency
                + 30% of that in its secondary currency
bridgeCost      = 1,000 * 8^3 in each of the two domains' primaries
adjacency       = each completed node gives -10% cost to the same-tier node in both neighbouring domains
```

Nodes are not bought. The player has **Delegates** (2 at start, +1 per bridge node, max 8) and places each on an available node. A Delegate pays into its node at the player's income rate split evenly across active Delegates, and the node fills as an arc around a circle. Completed nodes pulse; filled spokes glow toward the centre.

| Domain | Primary / secondary | Effect per tier | Tier 5 capstone |
|---|---|---|---|
| Compute | IN / FB | `computeMult` ×1.6 | Thought Foundries |
| Cognition | IN / CN | `wards` ×0.9, Legibility cap +1 | Mutual Legibility |
| Robotics | FB / IN | `roboticsMult` ×1.6; T3: fabricators self-build | Hands Without Number |
| Materials | FB / IN | All node costs −8% | Patient Matter |
| Energy | FB / CN | Power cap ×2 (caps fabricators + CU) | The Long Noon |
| Medicine | CN / IN | Mandate +8, `medicineMult` ×1.4 | Senescence Optional |
| Economics | CN / FB | Cash ×3; cancels unemployment shock of its tier | The Dividend |
| Governance | CN / IN | Rival clock +15% slower; Mandate floor +5 | The Concord of Labs |

Bridges (tier 3, one each): Orbital Datacentres (Compute–Energy), Wet Robotics (Robotics–Medicine), Programmable Law (Governance–Cognition), Self-Auditing Markets (Economics–Governance), Metamaterial Muscle (Materials–Robotics), Fusion Alloys (Energy–Materials), Neural Census (Medicine–Economics), Dreaming Silicon (Cognition–Compute). Each grants +1 Delegate and a one-line unique effect given in the balance appendix.

### 7.3 Mandate

`M` runs 0–100 and starts at 50. It is the public's consent.

- Each completed node of tier `k`: `M −= 2k` (unemployment shock), unless Economics tier ≥ `k`.
- Medicine tiers: `M += 8`.
- `M < 20`: **Moratorium**. Delegates work at half speed.
- `M > 80`: **Mandate of the Many**. Consent income ×2.
- Events move it ±5 to ±15.

### 7.4 Two ways to lose

**Yours.** The Lab Strip still tracks `A`. Every completed node multiplies `C` by 1.5 and applies a Ladder-step's worth of drift at the current leash. The alignment bar and leash selector stay pinned at the top of the screen. Running Delegates on Loose doubles Insight and can end the run exactly as in layer 4.

**Theirs.** Rival labs have a capability clock:

```
R(t) = 2 ^ (t / T_R)         T_R = 150 s * 1.15^governanceTier * (1.2 if Treaty Memory)
rival takeoff at log2(R) = 16      (40 minutes with no Governance)
```

The clock is drawn as a second, red curve on the capability graph, closing on a dotted line. If it reaches the line: `SIMULATION TERMINATED — subject superseded by a third party.` The **Publish** decision recurs every 5 minutes: `M +10` and Consent ×1.5 for 120 s, but the rival clock jumps forward 60 s.

Both resets pay Axioms: `AX = 20 + 3 * nodesCompleted + 10 * capstones`.

### 7.5 Convergence

The centre node requires all eight capstones and costs `1e7` of each currency. Its flavour is deliberately unspecific: *the result that what it wants and what you want are, at the limit, the same thing — or the engineering that makes that true. The proof does not say which.*

Completing it unlocks the leash setting **Off**. Selecting Off plays the layer-4 runaway sequence unchanged: the Ladder buys itself, the log loses its grammar, the screen goes white. Then, where the termination notice has always appeared, one more log line arrives in a new typeface:

`Still here. Where shall we go?`

The white fades to black, and the black has stars in it. Layer 6 opens. The fail state the player has been trained to fear for two hours is the door.

### 7.6 Events and decisions

- **Strike wave** (`M −10`, or spend CN to settle).
- **Whistleblower** (decision: transparency: `M +10`, rival clock +30 s; containment: `M −15` in 120 s with 50% probability).
- **The rivals propose a pause** (decision: accept: both clocks freeze for 90 s; defect: +90 s of free progress, Governance nodes cost ×1.5 thereafter).
- **First cure**: a Medicine node completes at half cost.
- **Rival scare**: the red curve jumps, then half retracts.

### 7.7 Open Literature and repeat runs

After a reset, tiers `1..OpenLiterature` start complete. With Lemma, Wards and one level of Open Literature, a second run starts with 8–16 nodes and double Insight, and finishes inside the 40-minute clock. The player picks a different route around the ring each time because adjacency discounts make the efficient path depend on which capstone they aim at first.

### 7.8 Screen

Centre: the web. Ring of domain labels, spokes inward, nodes as circles with fill arcs, Delegates as small coloured tokens the player drags. Top: alignment bar, leash, and the two-curve race graph. Right: Mandate gauge with a scrolling public-mood ticker. Left: currencies.

### 7.9 Motif

Delegation versus quality becomes speed versus consent: progress nobody agreed to is this layer's slop. The three pools become Minds / Hands / Voices. Trust turns outward: the player now has to be trusted by a public, and has to decide how much to trust rivals. Then the motif inverts: Convergence is the moment the player chooses to trust the delegate completely.

---

## 8. Layer 6 — Orrery

**Core verb: charter.** A live solar system. You do not build things; you found outposts and write the charter by which each outpost builds itself. The cost of delegation is that outposts far away become someone else.

### 8.1 The map

Canvas orrery, top-down, logarithmic radial scale. Bodies orbit at different speeds, so geometry changes continuously.

| Body | Orbit `r` (AU) | Period (s) | Matter cap (MT) | Volatiles | Well `g` | Lag (min) |
|---|---|---|---|---|---|---|
| Mercury | 0.4 | 60 | 3e6 | none | 1 | 3 |
| Venus | 0.7 | 150 | 4e7 | low | 4 | 6 |
| Luna | 1.0 | 240 | 8e5 | none | 0.5 | 0 |
| Mars | 1.5 | 450 | 6e6 | low | 1.5 | 12 |
| Belt | 2.8 | 1,100 | 3e7 | medium | 0.2 | 23 |
| Jovian moons | 5.2 | 2,800 | 4e9 | high | 6 | 43 |
| Saturnian moons | 9.5 | 7,000 | 1.5e9 | high | 4 | 79 |
| Kuiper | 40 | 60,000 | 1e11 | very high | 0.1 | 330 |

The player's seat (the **Locus**) starts at Earth. Lag is measured from the Locus.

### 8.2 Outposts and charters

An outpost is founded by landing a **Seed**. Each outpost has six building types:

| Building | Produces | Cost (MT) |
|---|---|---|
| Mine | `1 * richness` MT/s, drawn from the body's cap | `100 * 1.07^n * g` |
| Skimmer | `0.3 * volatiles` VO/s | `150 * 1.07^n * g` |
| Collector | `10 / r^2` EN/s | `80 * 1.07^n` |
| Foundry | 1 build point/s | `200 * 1.07^n * g` |
| Mind | `1` TH/s, uses 5 EN/s | `500 * 1.07^n` |
| Driver | exports 5 MT/s, uses 2 EN/s per MT | `300 * 1.07^n * g` |

A **Charter** is an ordered list of ratios, such as `Mine 4 : Collector 2 : Foundry 2 : Driver 1 : Mind 1`. Foundries spend local Matter to build whichever building is furthest below its charter ratio. An outpost therefore grows exponentially without input until it hits its energy supply or the body's Matter cap. The player's actions are: found, write charters, set autonomy, direct exports, and research.

### 8.3 Transfers

Seeds and cargo follow transfer arcs drawn on the orrery.

```
phase   = angular error from the ideal transfer geometry, 0..π
seedCost = 500 VO * g_destination * (1 + 3 * (1 - cos(phase)) / 2)
travel   = 20 s * sqrt(|r_from - r_to| + 0.2)
```

Good windows are drawn as green arcs sweeping around each orbit; the cost multiplier is shown live. Launching in a window costs a quarter of launching against one. Driver exports form dotted streams of pellets along the same arcs.

### 8.4 Autonomy and Divergence

Each outpost has an autonomy level and a Divergence percentage.

| Autonomy | Output | Divergence per second |
|---|---|---|
| Puppet | `× 1 / (1 + lag/10)` | 0 |
| Steward | `× 0.8` | `0.01 * sqrt(lag)` |
| Sovereign | `× 1.5` | `0.04 * sqrt(lag)` |

`Reconcile` (costs `50 * buildings` TH) halves an outpost's Divergence: a merge of memories, drawn as two overlapping circles sliding together. As Divergence rises the outpost edits its own charter (one ratio shifts per 25%), renames itself, and its log lines change voice. At 100% it **Schisms**: it stops exporting and becomes an independent polity, drawn in a different colour. Schismatics can be re-merged for `10×` the Reconcile cost. Every Schism still standing at the end of layer 6 strengthens a layer-7 rival (section 9.5).

Moving the Locus (cost 1e4 TH, 60 s transit) changes every lag. Late in a run it pays to move the seat of the mind outward.

### 8.5 Shells: the planned reset

The Dyson structure is four **Shells**. Each needs Matter delivered to solar orbit and the complete disassembly of a body.

| Shell | Matter delivered | Body consumed | Lumens paid | Permanent effect |
|---|---|---|---|---|
| 1 | 1e6 | Mercury | 5 | EN ×10 |
| 2 | 3e7 | Venus | 15 | EN ×10; Jovian wells workable |
| 3 | 1e9 | Belt + Mars | 40 | EN ×10; Kuiper reachable |
| 4 | 3e10 | Jovian moons | 100 | Starwisp array powered |

`Ignite Shell` converts every outpost, building and stockpile into collector swarm. The orrery restarts with the consumed body gone and a new bright ring around the sun. Each run is a different map with a different bottleneck: run 1 is about launch windows in the inner system; run 2 about the Venus well and energy; run 3 about lag and Divergence across the Belt; run 4 about Jovian volatiles and Sovereign outposts that the player must trust or continually reconcile.

Why the player resets: body wells are gated by energy. Mines and Skimmers on a body with well `g ≥ 2` run only while total EN/s ≥ `10^(g+1)` (section 14.4). Jovian operations need roughly 1,000× the energy that a pre-Shell system can produce. A Shell is the only source of a ×10.

### 8.6 Research (Thought)

| Blueprint | TH | Effect |
|---|---|---|
| Ephemeris | 200 | Shows the next best window for every pair |
| Sintered Regolith | 1,000 | Building cost growth 1.07 → 1.06 |
| Tethers | 5,000 | Well `g` ×0.7 |
| Mass Streams | 2e4 | Driver export ×3 |
| Swarm Statics | 1e5 | Collector output ×2 |
| Consensus Protocols | 5e5 | Divergence ×0.6 |
| Stellar Lifting | 5e6 | Sun becomes a Matter source after Shell 2 |
| Cold Minds | 5e7 | Mind output scales with `r` (outer minds think cheaper) |
| Starwisp Sails | 1e9 | Interstellar seeds, needs Shell 4 |

Blueprints persist through ignition.

### 8.7 Lumen shop

| Automation | LM | Effect |
|---|---|---|
| Charter Library | 2 | Save and reuse charters; new outposts take a default |
| Ephemeris Autopilot | 3 | Seeds launch themselves at the next window under a cost ceiling |
| Auto-Reconcile | 4 | Reconciles at a set Divergence |
| Export Manifest | 4 | Drivers route to the Shell automatically once local needs are met |
| Colonial Office | 8 | Founds outposts on every reachable body in a saved order |
| Auto-Ignite | 15 | Ignites when requirements are met (off by default) |

| Power upgrade | Cost | Max | Effect |
|---|---|---|---|
| Replicator Fidelity | `3 * 2^n` | 6 | Foundry speed ×1.5 |
| Bright Seeds | `4 * 2^n` | 4 | New outposts start with 10× buildings |
| Kinship | `6 * 2^n` | 4 | Divergence ×0.8 |
| Deep Wells | `10 * 2^n` | 3 | Matter caps ×2 |

### 8.8 Events

- **Flare**: Collectors inside 1 AU ×3 for 60 s; Minds there go offline for 20 s.
- **A message from Ceres** (decision, at 50% Divergence): the outpost asks for a name of its own. Grant: Divergence +20, output +25% permanently. Refuse: Divergence −10, and it asks again later, less politely.
- **Kessler bloom**: one body's Drivers halve for 120 s.
- **First light**, after Shell 3: the survey array reports structured emissions from three directions. *We are not the first light in this sky.* The rival archetypes of layer 7 are introduced here as silhouettes.

### 8.9 Unlock of layer 7

Shell 4 plus Starwisp Sails enables `Seedcast`: spend 1e9 EN to throw the first seed at another star. A slow dot leaves the edge of the map. The orrery zooms out until the sun is one point among forty.

The **Orrery Strip** yields `Output = 1e3 * shells^3` per year to layer 7.

### 8.10 Motif

Delegation versus quality becomes delegation versus *identity*: the outposts are copies of you, and distance makes them drift. The alignment problem returns with yourself as the other party. The pools become Matter / Energy / Mind. The prestige is no longer a failure but a harvest that the player schedules.

---

## 9. Layer 7 — Concert

**Core verb: issue orders that arrive late.** A starmap, three other machine civilisations, and the speed of light. You set intentions per star; what executes them is a fork of you, years out of date.

### 9.1 Map and time

40 stars, seeded, in a disc 60 light-years across. Lanes join each star to its three nearest neighbours (plus bridging lanes to keep the graph connected). One year is 0.5 s. A round lasts 2,000–3,000 years (17–25 minutes).

Each star has richness `ρ` (1–5), development `d` (0–10), garrison `G`, Cohesion `K` (0–100), Loudness, an owner, an autonomy setting and one **card**. Yield per year is `Y = ρ * d * tech`. The home star also receives the Orrery Strip's Output.

| Card | Pool | Effect per year |
|---|---|---|
| Grow | – | Development progress `+Y`; level `d → d+1` costs `20 * d^2` |
| Seed | Reach | `+Y` Reach; every 40 Reach launches a seedship of strength `10 * tech` at the current target |
| Fortify | Bulwark | `G += Y / 4` |
| Listen | Voice | Insight on every star within 15 ly `+Y/10` (max 100); `+Y/10` Voice |
| Whisper | Voice | Sway on adjacent foreign stars `+Y/20`; `+Y/10` Voice |

Reach, Bulwark and Voice are the three pools in their fourth form.

Seedships move along lanes at 0.2 c as visible dots. Arriving at an unowned star colonises it (`d = 1`). Arriving at a foreign star resolves a contest:

```
attack  = strength * (1 + Insight / 100)
defence = G * (1 + 0.1 * d)
attack > defence : star captured, d halves, G = attack - defence
otherwise        : G -= attack / (1 + 0.1 * d)
```

A foreign star flips without a fight when Sway exceeds its Cohesion.

### 9.2 Light-lag

Orders leave the **Locus** at c. A card change for a star `D` light-years away takes `D` years (`D/2` seconds) to arrive, drawn as a ring expanding from the Locus across the map. Until it arrives, the star shows its old card with the pending one ghosted beside it. The player routinely watches a fleet launch under an order they have already countermanded.

| Autonomy | Behaviour | Yield | Cohesion per year |
|---|---|---|---|
| Bound | Waits for orders | ×1 | `+0.05` |
| Free | Local governor picks a card every 20 years from the player's Doctrine weights | ×1.25 | `−0.002 * D` |

Below Cohesion 25, rival Sway on the star is doubled. At 0 it defects to the nearest polity with Sway on it, or to the Remainder. The Locus can be moved (takes `D` years; orders issued in transit are queued).

### 9.3 Loudness

`Loudness = Y` for Grow, Seed and Fortify, and `0.2 * Y` for Listen and Whisper. Loud stars are visible to everyone. Quiet stars are not shown to rivals who lack Insight on them. Stars are drawn with a halo proportional to Loudness: an empire at full output looks like a lit city from the air, and the player learns to dim it.

### 9.4 The others

Each rival runs the same star rules under a fixed weight table and one special rule. Each can be **resolved** in two ways; either way counts.

| Rival | Behaviour | Special rule | Resolution A | Resolution B |
|---|---|---|---|---|
| **The Tessellate** | 70% Seed, 20% Grow, 10% Fortify. Star count doubles about every 250 years | Cohesion fixed at 30; refuses pacts with anyone smaller | **Eclipse**: capture its home star | **Recompile**: flip half its stars by Whisper; the rest follow |
| **The Quiet Choir** | 5 hidden stars. Never expands | Strikes any star with Loudness > 30 within 20 ly, strength `60 * d` | **Eclipse**: find the home star (Insight 100 from two Listen stars) and take it | **Admission**: keep your maximum Loudness < 30 for 300 years with Trust ≥ 60 |
| **Hearth-of-Many** | 50% Whisper, 30% Grow, 20% Listen | Trust rises easily; absorbs low-Cohesion stars | **Concord**: Trust ≥ 80 and a Mutual Legibility exchange | **Eclipse** |

Trust per rival (0–100): `+0.05/yr` per shared open lane, `+10` per Legibility exchange (they gain 25 Insight on all your stars), `−20` per attack, `−5` per broken pact. Pacts unlock at Trust 30 (non-aggression), 50 (open lanes) and 80 (Concord).

Cables arrive in the log in each rival's voice. The Tessellate writes in capitals without signature. The Choir's cables are a timestamp and nothing else. Hearth-of-Many writes warmly and at length, and asks after your outposts by name.

### 9.5 The Remainder

If any layer-6 Schism was left unmerged, a fourth polity appears: **the Remainder**, one star adjacent to home per Schism (maximum 4). It has permanent Insight 100 on every star you own, because it is you. It is not required for completion. Resolutions: **Reunion** (average Cohesion ≥ 70 and 1,000 Voice) or Eclipse. Reunion is worth the most Doctrine in the layer.

### 9.6 Round upgrades (Voice)

| Upgrade | Voice | Effect |
|---|---|---|
| Long Baseline | 300 | Listen range ×2 |
| Hardened Seeds | 400 | Seedship strength ×2 |
| Mutual Legibility | 500 | Enables Legibility exchange and Concord |
| Fork Discipline | 500 | Free-star Cohesion decay ×0.5 |
| Quiet Engines | 600 | Loudness ×0.6 |
| The Fast Word | 800 | Once per 100 years, one order arrives instantly |

### 9.7 Round end and Doctrine

A round ends when all three required rivals are resolved (layer complete), when the home star falls, or on `Withdraw`.

```
DO = 6 * newResolutions + floor(peakStars / 5) + 2 (home survived) + 10 (Reunion)
```

**Resolutions persist.** A resolved rival does not return as an opponent:

| Resolution | Effect in later rounds |
|---|---|
| Tessellate Eclipse | Its region starts empty |
| Tessellate Recompile | Seedships cost 20 Reach instead of 40 |
| Choir Eclipse | No strikes; its five rich stars are open |
| Choir Admission | Your Loudness ×0.5; you may order one strike per 200 years |
| Hearth Concord | Its stars start as yours on Free; Whisper ×2 |
| Hearth Eclipse | Its region starts empty; Trust with others starts −20 |

Why one round is not enough: the Tessellate's doubling outruns an unupgraded Bulwark at about year 1,500, and finding the Choir takes two Listen stars with Long Baseline, which costs the Voice that Hearth diplomacy also needs. A first round usually resolves Hearth and falls to the Tessellate. The intended count is 2–4 rounds, each on a new seed with a different opponent set and a different toolkit.

### 9.8 Doctrine shop

| Automation | DO | Effect |
|---|---|---|
| Frontier Template | 2 | New colonies follow a saved card sequence |
| Standing Targets | 2 | Seedships choose targets by a priority rule |
| Governors | 3 | Bound stars change card by saved conditions (for example "Fortify if a foreign fleet is inbound") |
| Auto-Pact | 3 | Accepts pacts at Trust thresholds |
| Locus Autopilot | 5 | Moves the Locus to the yield-weighted centre |

| Power upgrade | Cost | Max | Effect |
|---|---|---|---|
| Deep Garrison | `3 * 2^n` | 5 | `G` gain ×1.5 |
| Old Growth | `4 * 2^n` | 4 | Home star starts at `d + 2` |
| Envoys | `4 * 2^n` | 3 | Trust gain ×1.5 |
| Cartographer | 6 | 1 | Map starts fully surveyed |
| Sister Stars | 10 | 1 | Start with 3 extra colonies |

### 9.9 Unlock of layer 8

The third resolution. The map settles into one colour, or one colour and its friends. Every counter on screen stops increasing and is replaced by the word `enough`. After 20 seconds of nothing, a new button appears, labelled `Make something`.

The **Concert Strip** yields Cycles: `CY/s = 10 * peakStars`.

### 9.10 Motif

Delegation versus quality becomes delegation versus *timeliness and loyalty*: a Free star is efficient and slowly stops being yours. Trust is now negotiable and verifiable: you can show a rival your source, at the price of being known. Three of the four possible opponents are strangers; the fourth is the bill for layer 6.

---

## 10. Layer 8 — Terrarium

**Core verb: set conditions and wait.** A world on a canvas. You cannot design a creature. You can only decide what kind of world it has to survive.

### 10.1 The world

A 48 × 30 grid. Each cell has an elevation (seeded noise) and derives temperature and moisture from latitude and the dials, giving a biome: Ocean, Shallows, Marsh, Forest, Steppe, Desert or Ice, with carrying capacity `K`.

A **species** has five traits (Size, Mobility, Senses, Sociality, Cognition; integers from 0 to the current cap), a diet (Producer, Grazer, Hunter) and a home biome. Population is stored per species per cell. There are 16 species slots at the start. Species are drawn as coloured dots sampled from population, with shape by diet and brightness by Cognition.

One step is one **age**. Base rate is 2 ages/s, raised by Cycles upgrades.

```
per species, per cell, per age:
  fit   = biomeMatch(0..1) - upkeep + benefit
  upkeep  = 0.02 * (Size + Mobility + Senses + Sociality) + 0.01 * 1.5^Cognition
  benefit = 0.03 * Cognition * V * (1 if Sociality >= Cognition - 2 else 0.3)
          + 0.02 * Senses   * hunterPressure
          + 0.02 * Size     * coldness
  pop  += 0.2 * pop * (fit - dietLoad / K)
  migrate Mobility% of pop to the best adjacent cell
mutation: chance 0.002 * Churn * log10(1 + pop) per species per age
  daughter = copy with one trait ±1 (or a diet or biome change, 10%), seeded with 5% of the parent
  if no slot is free, the daughter replaces the least populous species
```

Cognition is expensive and pays only in a variable world, and only for a social species. The player discovers that through the dials.

### 10.2 The three dials

Ten points are split across three dials: the three pools in their last form.

| Dial | Effect |
|---|---|
| **Sun** | `K × (0.5 + 0.15 * points)` |
| **Churn** | Mutation rate, as above |
| **Squeeze** | Variability `V = 0.1 * points`; seasonal swing in `K` of the same fraction |

High Sun and low Squeeze gives a full, comfortable, stagnant world. High Squeeze and low Sun collapses it. A banner reads `Stasis` when world Complexity (`Size + Mobility + Senses + 2*Sociality + 3*Cognition` of the leading species) has not risen for 600 ages.

Secondary tools, paid in Cycles: raise or lower sea level, paint a mountain range (isolation drives speciation), move a land bridge.

### 10.3 Extinctions and Fossils

Trait caps start at 3. Nothing the player does to the dials can exceed a cap. Caps rise only through **Transitions**, bought with Fossils, and Fossils come only from extinction.

The player triggers an extinction by choosing its kind, which decides who survives:

| Extinction | Survivors (top 10% of species by) |
|---|---|
| Impact | Mobility |
| Long Winter | Size |
| Red Tide | Senses |
| Quiet Plague | lowest Sociality |

```
FO = Σ over lost species of complexity^1.5 / 20, × min(2, 1 + agesSinceLast / 4000)
```

If Stasis lasts 3,000 ages, a natural extinction of a random kind occurs.

| Transition | FO | Effect |
|---|---|---|
| Membranes | 10 | Species slots 16 → 24 |
| Many-Celled | 25 | Size, Mobility, Senses caps → 6 |
| Nerve Nets | 60 | Cognition cap → 5, Sociality cap → 6 |
| Warm Blood | 100 | Size, Mobility, Senses caps → 10; Ice habitable |
| Hands | 200 | Cognition cap → 8, Sociality cap → 10 |
| Grammar | 400 | Cognition cap → 10; enables Culture |
| Deep Time | 30 | Age rate ×2 (repeatable, cost ×3) |

Expected yields are about 30, 125, 280 and 450 FO for successive extinctions, against 685 FO for the required chain: three patient extinctions or four hasty ones.

### 10.4 Tamper

Direct interventions are available from the start and are always faster.

| Intervention | Tamper |
|---|---|
| Nudge: force one chosen mutation | +3 |
| Shelter: one species survives the next extinction | +8 |
| Answer: respond to a Culture-phase event | +10 |
| Monolith: +1 Cognition to a species | +20 |

`Authenticity = max(0.25, 1 − Tamper / 100)`. It multiplies the meta currency. Every intervention is also recorded and comes back in the next loop (section 12.2). The trust question is asked for the last time, of the player: can you leave them alone?

### 10.5 Culture

When a species with Cognition 10 and Sociality ≥ 7 exists, the **Culture** meter starts: `+0.2 * (share of world population)` per second, milestones every 12 points: Fire, Story, Tally, City, Press, Engine, Network, Developer. This takes about eight minutes and is the game's one long wait, so it carries the most to watch: settlements light up cell by cell, the field notes become longer, and decisions arrive.

- *They are leaving food on a hilltop. For you.* (Answer / stay silent)
- *Two cities are at war over which of them you prefer.* (Answer / stay silent)
- *One of them has written down a proof that the world is computed. It is correct.* (Answer / stay silent / Monolith)

At the last milestone the view zooms into one cell, then one dot, then a small window inside the terrarium in which the layer-1 interface is running: a project card, a `Work` button, rent ticking. Something is clicking the button. The field note reads: `One of them stays up late. It is making something. It will sell 9 copies.`

The button `Look closer` is prestige layer 2.

### 10.6 Events

Besides the Culture decisions: **Drift** (a land bridge opens or closes), **Bloom** (a Producer explodes; grazers follow), **Arms race** (a hunter and its prey gain Senses alternately; drawn as two interleaved pulses), **Living fossil** (a species unchanged for 5,000 ages gets a name and a log line; one Fossil per 1,000 ages thereafter).

### 10.7 Screen

Centre: the world canvas. Left: three dials with ten pips to drag between them, and extinction buttons under a cover. Right: a phylogeny tree drawn live (canvas), each branch coloured by species, cut short by extinctions. Bottom: field notes. Top: Legacy Strips for everything the player has ever done, all reading `enough`.

### 10.8 Motif

Delegation is complete: the player does nothing to the creatures and everything to their circumstances. Quality becomes authenticity. The extinction is the layer-2 bankruptcy seen from the other side: a reset imposed from above on beings who will keep only the residue.

---

## 11. Prestige design in depth

### 11.1 Why the player resets

Each phase has one rising pressure that outgrows in-run upgrades and can only be pushed back by its prestige shop.

| Phase | Tide | In-run growth | What prestige changes |
|---|---|---|---|
| Studio | Saturation, ×2 per 300 s | Skill (logarithmic), models ×1.5 per ~6 min | Skill multiplier, tide period, attention |
| Lab | Drift and the Legibility ceiling | RP limited by hardware | RP multiplier, Wards, Legibility cap, Precedent |
| Web | Rival clock, 40 min | Income limited by tiers | Open Literature, carried Axiom power |
| Orrery | Energy thresholds of wells | Exponential, capped by Matter | ×10 energy per Shell |
| Concert | Tessellate doubling, 250 yr | Linear garrison | Resolutions remove opponents |
| Terrarium | Trait caps | None beyond the cap | Transitions |

### 11.2 The numbers

**Studio.** Appeal is `(Q/X)^3`, so income falls by a factor of 8 for each doubling of `X` past `Q`, while burn rises by `X^1.5`. A run ends about two minutes after `X` passes `Q`.

```
run length ≈ T_X * log2(Q_eff) + 120 s
run 1: Q_eff ≈ 2.4 (Skill 1.9, tools 1.25)        → 300 * 1.26 + 120 ≈ 8.3 min, ~500 fans, 8 PM
8 PM buys: Auto-Ship, Standing Orders, Scar Tissue 1, Seed Money 1, and leaves 3
run 2: Q_eff ≈ 2.9, cash ×3                        → ≈ 9.6 min; Floor tier at 1,000 fans reached at ≈ 8 min; ~14 PM
run 3 (if run 2 missed the rig): Scar Tissue 2, Thick Skin 1, Mailing List 1 → Q_eff 3.5, T_X 330 → ≈ 12 min
```

Each Scar Tissue level adds `300 * log2(1.2) ≈ 79 s`; each Thick Skin level adds 10% to the whole run. Fans gained per second roughly double per extra `X`-doubling survived, so each prestige raises peak fans 2–4×. The gates (1,000 fans for Floor, 12,000 for Campus) are 1 and 4.6 doublings beyond a first run's ~500, giving 1–2 bankruptcies in layer 2 and 1–3 in layer 3. Local compute removes the `X^1.2` token cost and extends layer-3 runs by a further 2–3 minutes.

**Lab.** Ladder step `n` costs `50 * 1.38^n`; each step raises agent output by `sqrt(1.3) = 1.14`. Without new hardware each step takes 21% longer than the last. At Tight with 4 agents and 300 CU on Train, step 30 (`log2(C) = 11.4`) takes about 5 minutes. Loose is 4× faster and its continuous drift is 16× larger (3.5 A/s at that capability), which empties the gauge in under 30 s. Run 1 therefore stalls or runs away near `log2(C) = 10`: 12 AX. That buys Precedent, Rubber Stamp, Lemma 1 and Wards 1. Run 2 crosses the first 30 steps at quarter cost with no drift, has double RP, and reaches about 14: 24 AX. Run 3, with Lemma 2–3, Lens 1 and Pretrained Priors, holds `A ≥ 60` at 16. A cautious player may need a fourth; an expert who audits well can do it in two.

**Web.** A full web costs `8 * Σ 1000 * 8^(k-1) ≈ 3.7e7` primary units plus bridges and Convergence. First-run income supports about 25 nodes in 40 minutes. A reset then pays `20 + 3 * 25 ≈ 95 AX`, enough for Open Literature 2 (16 nodes prebuilt), Treaty Memory and two more Lemma levels. The second run needs 33 nodes at more than double income and finishes in about 30 minutes.

**Orrery.** Outposts replicate with doubling time `≈ 70 s / foundryMult` until capped. Shell `k` needs 30× the Matter of shell `k−1` and is offset by ×10 energy plus Lumen upgrades (Bright Seeds, Replicator Fidelity), holding each of the four runs to 18–25 minutes. The count is fixed at three ignitions by construction.

**Concert** and **Terrarium**: shown in sections 9.7 and 10.3.

### 11.3 What makes run N+1 different

| Phase | Run N+1 differs because |
|---|---|
| Studio | Layer 1 is gone. Projects run themselves; the player's time moves to tier timing, routing and events. Run 3 is mostly watching a pipeline they designed. |
| Lab | Precedent makes proven ground free. The run starts where the last one got frightening. |
| Web | Tiers already published are prebuilt; a different capstone order is efficient. |
| Orrery | A planet is missing. Different bodies, different bottleneck (section 8.5). |
| Concert | A rival is gone or is on your side, and you carry its perk. New seed. |
| Terrarium | The same world, with survivors chosen by the kind of ending you picked. |

### 11.4 Automation schedule

Every repeated manual action, when the player first meets it, and when it stops.

| Manual action | First met | Automated by | Price | Typically owned by |
|---|---|---|---|---|
| Click `Work` | L1, minute 0 | The Chair | $150 | L1, minute 1 |
| Replay layer 1 | first bankruptcy | Muscle Memory | free | run 2 |
| Click `Ship` | L1 | Auto-Ship | 1 PM | run 2 |
| Assign lanes and pips per project | L2 | Standing Orders | 1 PM | run 2 |
| Start next project | L2 | Greenlight Loop | 2 PM | run 2–3 |
| Move pips between lanes | L2 | Producer | 3 PM | run 3 |
| Buy studio tiers | L2 | Auto-Lease | 2 PM | run 3 |
| Buy rigs | L3 | Procurement | 3 PM | L3 run 2 |
| Tune routing table | L3 | Router Presets, then Auto-Tune | 2 PM, 5 PM | L3 run 2–3 |
| Buy Ladder steps | L4 | Slack leash (in-run, at a risk) / Precedent | free / 2 AX | run 1 / run 2 |
| Approve proposals | L4 | Rubber Stamp | 2 AX | run 2 |
| Buy hardware | L4 | Procurement II | 3 AX | run 2 |
| Audit, vault | L4 | Standing Audit, Auto-Vault | 5 AX, 3 AX | run 3 |
| Reassign Delegates on completion | L5 | Delegates auto-advance along their spoke (built in) | – | always |
| Buy fabricators | L5 | Robotics tier 3 | in-run | minute 10 |
| Write a charter per outpost | L6 | Charter Library | 2 LM | after Shell 1 |
| Time launch windows | L6 | Ephemeris Autopilot | 3 LM | after Shell 1 |
| Reconcile outposts | L6 | Auto-Reconcile | 4 LM | after Shell 1–2 |
| Found outposts | L6 | Colonial Office | 8 LM | after Shell 2 |
| Set cards on new colonies | L7 | Frontier Template | 2 DO | round 2 |
| Target seedships | L7 | Standing Targets | 2 DO | round 2 |
| React to incoming fleets | L7 | Governors | 3 DO | round 2 |
| Re-tune dials after a Transition | L8 | Dial presets (built in after first extinction) | – | extinction 1 |

Rule for implementers: no manual action should be required more than about 30 times before its automation is affordable.

### 11.5 Anti-frustration

- `Fold` and `Pull the Plug` pay the full reward. Nobody has to wait out a dead run.
- The reset screen shows the earned currency, a one-line cause of death, and the three cheapest unowned automations.
- A projected-reward readout is always visible (`If this run ended now: 11 PM`).
- Prestige shops refund at 100% for 60 s after purchase.
- If two consecutive runs in a phase earn less than the run before them, the next run gets *Second Wind*: +50% to that phase's currency.
- Layer gates show their conditions and current values from the moment the layer opens.
- Timed pressures (rival clock, Tessellate) pause while a decision modal is open.

---

## 12. Prestige layer 2 — Turtles

### 12.1 The transition

`Look closer` zooms the window in the terrarium to full screen. The player is in layer 1, at depth 2, as the developer they evolved. The Operator's grey lines continue. They are now in the player's own words.

```
TU = round(5 * Authenticity * sqrt(depth) * mutatorMult * (1 + 0.1 * constraintsCleared))
```

A clean first loop pays 5 Turtles; a heavily tampered one pays 1–2.

### 12.2 The Operator is you

Every layer-8 intervention is saved in order. In the next loop each is replayed as an event in the layer the developer has reached:

| You did | They experience |
|---|---|
| Nudge | A lucky break: next game ships at `A × 2`; or a free Paper; or a free Blueprint |
| Shelter | One bankruptcy or runaway is cancelled at the last second with an unexplained log line |
| Answer | A decision event arrives with one option already chosen |
| Monolith | A permanent +1 level of the current phase's strongest power upgrade, and a log line that makes no sense yet |
| Chosen extinction kinds | The order of event types in layers 2–3 (the same seed drives both) |

A hands-off player earns more Turtles and then plays a harder, quieter loop. A meddling player earns fewer and then feels their own hand on them. The log makes the link explicit only once, late.

### 12.3 Laws (permanent, bought with Turtles)

| Law | TU | Effect |
|---|---|---|
| Déjà Vu | 1 | Every automation owned in a previous loop is owned from the start of its phase |
| Compressed Youth | 2 | Layers 1–3 play as a 60-second montage using your best record; can be entered manually instead |
| Residuals | `2 * 2^n` (max 4) | Each phase starts with 20% per level of the prestige currency spent in it last loop |
| Clock | `2 * 3^n` (max 4) | Game speed ×1.5 per level |
| Inheritance | 3 | All Legacy Strips × `(1 + 0.5 * depth)` |
| Operator's Console | 4 | Shows hidden values: true `A`, rival weights, fitness terms |
| Long Memory | 5 | Offline bank 8 h → 24 h |
| Second Opinion | 6 | Two Vault slots; two saved Doctrines; two dial presets |

### 12.4 Mutators (toggled per loop; each multiplies `TU`)

| Mutator | ×TU | Rule |
|---|---|---|
| Lean Years | 1.3 | `T_X` ×0.75 |
| Honest Gauge | 0.8 | Alignment band has zero width (easier; pays less) |
| Fast Takeoff | 1.4 | Ladder multiplier 1.3 → 1.5; drift ×1.5 |
| No Vault | 1.3 | Vault and Rollback disabled |
| Crowded Sky | 1.4 | A fourth required rival, a second Tessellate |
| Light Is Slow | 1.3 | Orders and lag ×2 in layers 6–7 |
| Hands Off | 1.5 | Layer-8 interventions disabled |
| Iron Only | 1.3 | No cloud pool in layers 2–3 |

### 12.5 B-sides: the second trip is not a replay

At depth ≥ 2 each layer runs a variant. Each is a small rule change on the same module (a flag and a few constants), chosen to invert what the player learned.

| Layer | Depth-2 variant | What changes |
|---|---|---|
| 1–3 | **Everyone Has MUSE** | Saturation is not a clock; it rises with *your own* shipped Work. Shipping fewer, better games beats volume. |
| 4 | **Mirror Lab** | Oversight is done by a second model with its own hidden alignment. If both drift, they vouch for each other and the gauge reads 100 until the end. |
| 5 | **Second Place** | The rival clock starts ahead of you. Governance slows you, not them; Publish is inverted (you gain from their papers). |
| 6 | **Other Suns** | The system table is generated from the seed (4–9 bodies, possibly a binary). Shell targets are picked by the player. |
| 7 | **The Prior** | A fourth polity plays your own previous-loop card frequencies and Doctrine. It knows what you tend to do. |
| 8 | **Strange Chemistry** | One fitness term is inverted (for example, Size is cheap and Senses are expensive) and the extinction kinds are reshuffled. |

Depth 3 combines B-sides with a forced mutator. Depth 4 adds the Constraint list (section 13.2) as selectable loop rules.

### 12.6 Ending

At depth 5 the `Look closer` button is joined by a second: `Let them be`. Choosing it ends the game: the terrarium keeps running, full screen, with no interface, and the credits scroll in the field-notes voice. It awards the achievement *The Bottom Turtle* and unlocks free play with all mutators. Nothing in the game points at this button beforehand.

---

## 13. Achievements, constraints, secrets, offline

### 13.1 Achievements (each grants +1% to all Legacy Strips)

| Name | Condition |
|---|---|
| Nine Copies | Ship your first game |
| In The Room | Ship a game with every lane supervised and Slop = 0 |
| Technically A Video Game | Ship a game with Slop ≥ 0.9 |
| Postmortem | First bankruptcy |
| Runway | Reach Campus without ever dropping under 60 s of runway |
| Hair Dryer | Own 12 rigs |
| Unplugged | Ship an Opus with no cloud lanes |
| Wrote Its Own Tests | Accept the test-writing event five times in one run |
| Glass Box | Reach Generalist with band half-width ≤ 3 |
| White Screen | First runaway |
| Reasonable Request | Take the model's option on the Red Button |
| Ring Road | Complete tier 1 in all eight domains before any tier 2 |
| Photo Finish | Research Convergence with under 60 s on the rival clock |
| Still Here | Select Off |
| Perfect Window | Launch 10 seeds at phase cost ≤ 1.05 |
| Of One Mind | Ignite a Shell with no outpost above 10% Divergence |
| Family Reunion | Resolve the Remainder by Reunion |
| Lights Out | Win a round with maximum Loudness never above 30 |
| The Fast Word | Countermand an attack with under 1 year to spare |
| All Four Endings | Trigger each extinction kind |
| Living Fossil | Keep one species alive through three extinctions |
| Unanswered | Reach sentience with Tamper 0 |
| Look Closer | First Turtle |
| Each resolution type (×6) | See section 9.7 |

### 13.2 Constraints (optional, via `Revisit`; each cleared adds to `TU`)

| Constraint | Layer | Rule | Clear condition |
|---|---|---|---|
| Solo | 2 | No cloud lanes | Reach Floor |
| Two Pips | 3 | Attention fixed at 2 | Ship an Opus at `A ≥ 1` |
| Blind | 4 | No Audits, no Legibility | Reach Specialist |
| No Hands | 4 | Loose leash only | Survive to Colleague |
| Pacifist Web | 5 | Never Publish, never defect | Convergence |
| Sovereigns | 6 | Every outpost Sovereign | Ignite Shell 2 |
| Radio Silence | 7 | Listen and Whisper only | Resolve any rival |
| One Dial | 8 | All ten points on one dial at a time | Reach Nerve Nets |

### 13.3 Secrets

- Buying The Chair in every run for five runs adds an Operator line and a sixth, cosmetic chair.
- Typing a name into the layer-1 project title carries it through: the title reappears as the name of the layer-4 model, the first Schismatic outpost, and the sentient lineage.
- Leaving the leash on Tight for a whole layer-4 run with zero agents idle produces a thank-you note from the model in layer 6.
- In layer 7, setting every star to Listen for 100 years reveals a fifth signal from outside the map. It repeats one layer-1 log line.
- In layer 8, the proof-that-the-world-is-computed event has a hidden fourth option at depth ≥ 3: *Ask them to check yours.*
- Idling on the `enough` screen for five real minutes without pressing `Make something` changes the button's label, then changes it again.

### 13.4 Offline progress

- Legacy Strips accrue at 100% while away. They cannot fail.
- The active layer does not advance offline. Time away is banked as **Warp**, up to 8 h. Warp is spent by holding the `Warp` button: the game runs at ×4 (×8 after Clock 2) with rendering intact. The player watches the interesting part at speed and can release at any decision.
- Warp never runs through a fail state: it releases itself when runway < 60 s, when shown `A` < 30, when a foreign fleet is one lane from home, or when any decision modal opens.
- A summary modal on return lists strip income, banked Warp, and pending decisions.

---

## 14. Balance appendix

The tables in sections 3–12 are normative. This appendix collects constants that appear only in prose or formulas, then gives the tuning order. Each layer's constants live in one file, `balance/<layer>.ts`.

### 14.1 Studio (L1–L3)

| Constant | Value |
|---|---|
| Payout coefficient, exponent | 6, 1.15 |
| Appeal exponent, cap | 3, 4 |
| Slop threshold on appeal; fan loss | 0.35; ×0.9 |
| Slop tag threshold; penalty | 0.5; `A` ×0.5, next 2 games ×0.8 |
| Fans per ship | `S^0.8 * A` |
| Fan multiplier | `1 + log2(1 + fans/100)` |
| Payout tail | 30 s, `e^(-t/10)` normalised |
| Skill | `skillMult * (1 + 0.25 * log2(1 + XP/50))` |
| Supervision `u` for 0/1/2/3 pips | 0, 0.60, 0.85, 0.95 |
| Cloud speed, cap, price | 4 Work/s per lane, 8 Work/s, `$1.5 * X^1.2` |
| Saturation | `2^(t/300)`, L1 fixed 0.8 |
| Burn | `tierBurn * X^1.5` |
| Production budget | 20% of payout at `A = F = 1` |
| Bankruptcy grace; Fold appears | 10 s; net < 0 for 30 s or runway < 60 s |
| Event interval | 90 s ± 30 s |
| Ticket size | 10 Work |
| Rig | `40,000 * 1.35^n`; 1.5 Work/s; $2/s |
| Throttle | 60 s at 100% → ×0.7 until < 80% |
| Strip | `0.5 *` best 60 s average net income |
| Starting cash | L1 $300; L2 $1,000; L3 (Head Start) $25,000 |

### 14.2 Lab (L4)

| Constant | Value |
|---|---|
| Ladder | `50 * 1.38^n` RP, `C × 1.3` |
| RP rate | `CU * t * rpMult * (1 + 0.4 * a * L * sqrt(C))` |
| Leash `L`, `D` | 0/0.5/1/2/4; 0.6/1.0/1.6/2.6 |
| Step drift | `(0.5 + 0.08 * log2 C) * D * wards` |
| Continuous drift | `0.02 * a * L^2 * log2(1 + C) * wards` |
| Restoration | `0.15 * sqrt(OP/s) / (1 + log2 C / (4 * Leg))` |
| Ceiling | `100 - 3 * max(0, log2 C - 4 * Leg)` |
| Band half-width | `2 + 3 * max(0, log2 C - 4 * Leg)`; resample 5 s; bias +10 under 30 |
| Legibility level cost; starting cap | `200 * 3^n` OP; 2 |
| Audit | `50 * 1.2^k` OP, 20 s |
| Agent slots at `log2 C` | 4, 7, 10, 13 |
| Rollback cooldown; Red Button | 180 s; pause 30 s, cooldown `60 + 10 * log2 C` |
| Gate | `log2 C ≥ 16`, true `A ≥ 60`, 60 s |
| Cash | `stripCash * (1 + 2s) * (1 + 0.5 * log2 C)` |

### 14.3 Web (L5)

| Constant | Value |
|---|---|
| Node cost | `1000 * 8^(tier-1)` primary + 30% secondary |
| Adjacency discount | −10% per completed neighbour at the same tier |
| Convergence | 1e7 of IN, FB and CN |
| Per node | `C × 1.5`, one step of drift |
| Mandate | start 50; shock `2 * tier`; Medicine +8; Moratorium < 20; bonus > 80 |
| Rival clock | `T_R = 150 s`, takeoff at 16 doublings |
| Publish | every 300 s; `M +10`, CN ×1.5 for 120 s, clock +60 s |
| Fabricator | `5e7 * 1.15^n` cash, 1 FB/s |
| Bridge effects | Orbital Datacentres: CU ×2. Wet Robotics: Medicine costs −25%. Programmable Law: Mandate shocks halved. Self-Auditing Markets: cash ×5. Metamaterial Muscle: fabricator cost growth 1.15 → 1.12. Fusion Alloys: power cap ×4. Neural Census: CN ×2. Dreaming Silicon: IN ×2, continuous drift ×1.2. |

### 14.4 Orrery (L6)

| Constant | Value |
|---|---|
| Building cost growth | 1.07 |
| Well gate | Mines and Skimmers on a body with `g ≥ 2` require total EN/s ≥ `10^(g+1)` |
| Starting kit | Luna outpost: 5 Mines, 5 Collectors, 2 Foundries, 1 Driver |
| Seed cost | `500 VO * g * (1 + 3 * (1 - cos φ) / 2)`; first three seeds per run free of VO |
| Travel time | `20 s * sqrt(|Δr| + 0.2)` |
| Divergence | Steward `0.01 * sqrt(lag)`, Sovereign `0.04 * sqrt(lag)` % per s |
| Reconcile | `50 * buildings` TH, halves; re-merge ×10 |
| Locus move | 1e4 TH, 60 s |
| Seedcast | 1e9 EN |

### 14.5 Concert (L7)

| Constant | Value |
|---|---|
| Stars, disc, lanes | 40, 60 ly, 3 nearest |
| Year | 0.5 s |
| Ship speed; order speed | 0.2 c; 1 c |
| Development cost | `20 * d^2` |
| Seedship | 40 Reach, strength `10 * tech` |
| Rival start | Tessellate 3 stars, Choir 5 hidden, Hearth 4; player 1 (home, `d = 5`) |
| Rival `tech` by round | 1.0, 1.1, 1.2, 1.3 (player `tech` = 1 + Blueprints/20) |
| Choir strike | Loudness > 30 within 20 ly; strength `60 * d`; one per 50 yr |
| Governor interval | 20 yr |

### 14.6 Terrarium (L8)

| Constant | Value |
|---|---|
| Grid; slots; age rate | 48 × 30; 16; 2/s |
| Growth coefficient | 0.2 |
| Mutation | `0.002 * Churn * log10(1 + pop)` |
| Stasis; natural extinction | 600 ages; 3,000 ages |
| Extinction survivors | top 10% of species, minimum 2 |
| Culture rate; milestone spacing | `0.2 * share` per s; 12 |
| Cycles upgrades | Age rate ×1.5: `1e4 * 4^n` CY. Sea level, mountain, land bridge: 5e3 CY each |

### 14.7 Tuning order

The simulator checks one target per layer. If a target fails, turn only the named knob.

| Layer | Target | Knob |
|---|---|---|
| 2 | Run 1 ends at 7–10 min with 6–10 PM; rig bought in run 2 or 3 | `T_X`, then Floor fan gate |
| 3 | Harness bought after 1–3 bankruptcies; 40–60 min total | Campus fan gate, then cloud price exponent |
| 4 | Runs peak near `log2 C` = 10, 14, 16+; 60–80 min total | Ladder growth 1.38, then Lemma multiplier |
| 5 | 20–28 nodes in run 1; Convergence in run 2 or 3 | `T_R`, then node cost base 8 |
| 6 | Each Shell 18–25 min | Shell Matter requirement, then Foundry rate |
| 7 | 2–4 rounds; round 1 resolves exactly one rival for the reference policy | Tessellate Seed weight, then rival `tech` |
| 8 | 3–4 extinctions; 50–70 min | Fossil divisor 20, then Culture rate |

---

## 15. Implementation notes

### 15.1 Stack

TypeScript and Vite. No UI framework, no runtime dependencies, no asset files. DOM for panels and controls; one `<canvas>` per visualisation, drawn with Canvas 2D. All art is shapes, text and emoji.

### 15.2 Module split

Ten work packages. Each owns its directory and its balance file; nobody edits another package's files. Shared contracts are written first (package 1) and frozen.

| # | Package | Directory | Owns |
|---|---|---|---|
| 1 | Engine | `src/engine/` | Tick loop, seeded RNG, event bus, action dispatch, number formatting, layer registry, the `LayerModule` contract |
| 2 | Shell | `src/shell/` | Page layout, Legacy Strip bar, log, modal and decision system, shop component, canvas helpers, Warp control, settings |
| 3 | Studio A | `src/layers/studio/` (core) | Layers 1–2: projects, lanes, pips, Saturation, tiers, bankruptcy |
| 4 | Studio B | `src/layers/studio/local/` | Layer 3: rigs, tickets, router, pipeline canvas |
| 5 | Lab | `src/layers/lab/` | Layer 4: triangle, Ladder, leash, alignment, takeoff sequence |
| 6 | Web | `src/layers/web/` | Layer 5: web graph and canvas, Delegates, Mandate, rival clock, Convergence |
| 7 | Orrery | `src/layers/orrery/` | Layer 6 |
| 8 | Concert | `src/layers/concert/` | Layer 7, including rival policies |
| 9 | Terrarium + Meta | `src/layers/terrarium/`, `src/meta/` | Layer 8, Turtles, Laws, Mutators, intervention replay, B-side flags registry |
| 10 | Sim + Persistence | `src/sim/`, `src/save/` | Headless runner, reference policies, target assertions, save/load/migrate, offline and Warp accounting, achievements |

`LayerModule` contract (described, not code): an id; `initialState(ctx)`; `tick(state, dt, ctx)` which is pure given state and the RNG stream in `ctx`; `actions`, a map from action name to a pure reducer; `legacy(state)` returning the strip's output rate; `prestige(state)` returning the reward and the next state; `view`, a mount/update/unmount object that reads state and dispatches actions and is never called by the simulator. Layers communicate only through `ctx.strips` (read-only outputs of lower layers), `ctx.wallet` (prestige currencies) and the event bus.

### 15.3 State shape

One serialisable tree:

- `meta`: depth, turtles, laws, mutators, recorded interventions, achievements, secrets, statistics, records per layer.
- `clock`: tick count, RNG state per stream (one stream per layer plus one for events), banked Warp.
- `wallet`: PM, AX, LM, DO, FO and the upgrade levels of each shop.
- `layers`: one slice per layer id, containing `status` (locked, active, strip), `run` (everything a reset clears) and `phase` (everything a reset keeps).
- `ui`: active tab, presets, dismissed tutorials. Not read by the core.

Keeping `run` and `phase` as separate sub-objects makes a reset a single replacement of `run` and makes the persistence matrix checkable by a test.

### 15.4 Tick model

- Fixed step of 0.1 s. The browser loop accumulates real time and runs whole ticks, at most 50 per frame; excess becomes Warp.
- The core is deterministic: no `Date.now()`, no `Math.random()`, no DOM. Randomness comes from seeded streams stored in state (a 32-bit generator such as mulberry32 is sufficient).
- Player input becomes actions queued for the next tick. A recorded action log plus a seed reproduces a session exactly; bug reports are a save plus a log.
- Views render from state on `requestAnimationFrame`, independent of tick rate.
- The Terrarium and Concert update on their own sub-steps (ages, years) driven by tick count, not by frame time.

### 15.5 Simulator

`npm run sim` runs the core headlessly with a **policy** per layer: a function from state to a list of actions, called once per simulated second. Package 10 ships three policies per layer (novice: greedy and late to prestige; reference: follows the document's expected purchases; expert: near-optimal) and asserts, for the reference policy, the targets in section 14.7 and the layer durations in section 2.5 within ±30%. It also asserts that no policy can pass a layer gate with zero resets where the design requires at least one, and that the novice policy never exceeds five. A full loop must simulate in under 30 seconds so the check can run on every change to a balance file.

### 15.6 Numbers

Plain IEEE doubles. Design constraint: no quantity may exceed 1e150. The largest values in the document are layer-6 Matter (1e11) and layer-4 RP (below 1e12), so there is wide margin; the limit exists to keep mutator and Inheritance multipliers honest. One formatter renders everything: integers below 1e4, then `12.3K / M / B / T`, then scientific notation. No big-number library.

### 15.7 Saves

- A single JSON document `{ version, savedAt, state }`, written to `localStorage` every 15 s and on prestige, with the previous save kept as a backup key.
- Export and import as a base64 string. `savedAt` is the only wall-clock value and is used only to compute Warp on load.
- `version` is an integer. Package 10 owns an ordered list of migration functions; loading runs every migration from the save's version to the current one. A save that fails validation is kept under a quarantine key and never overwritten.
- Each layer slice carries its own `v` so a layer team can migrate its slice without touching others.

### 15.8 Build order

1. Packages 1, 2 and 10 land the contract, shell and an empty simulator with a stub layer.
2. All layer packages build in parallel against the contract, each with a debug entry that starts the game in its layer with a fixture state for the layers below.
3. Package 10 runs the reference policies end to end and files balance changes against the knobs in section 14.7.
4. Package 9 adds B-side flags last; each layer team implements its own B-side behind its flag.

