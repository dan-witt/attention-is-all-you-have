# ATTENTION IS ALL YOU HAVE

*An incremental game in eight layers about delegation, and about who is watching.*

---

## 0. How to read this document

- Formulas are normative. `x` is a state variable, `cost(n) = base * growth^n` where `n` is the number already owned.
- All rates are per second of game time. Game time equals real time unless a speed modifier says otherwise.
- Constants marked **[S]** were exercised in a small throwaway simulation of the simplified formulas with a greedy or fixed policy while this document was being written. The results are quoted in section 4. Constants without the mark are estimates that the headless simulator (section 8) must confirm.
- Appendix A is the single source of truth for constants. If prose and appendix disagree, the appendix wins.

### The five ideas that make this game itself

If time runs short, cut anything except these.

1. **Attention never grows.** Every other number in the game goes up by dozens of orders of magnitude. Attention is a row of pips. You start with 3 and finish the first playthrough with 8 at most. Every layer asks what those same pips are worth now.
2. **The Triangle.** One small instrument recurs in every layer and gains a property each time: a dot, a line, a triangle, a triangle that moves by itself, a mesh of triangles, a triangle that obeys you late, several triangles held by copies of you, and finally a triangle that somebody else is moving.
3. **Resets are archived, not erased.** Every failed run is recorded as a **Ghost**. In layer 7 the rival AI civilisations are your own ghosts. The runs did not end when you left them. They kept going without you.
4. **The thing you prevent becomes the thing you do.** You spend two layers preventing runaway. Convergence lets you choose it, by taking your hands off. Layer 8 repeats this with observation: the last act of the game is to stop looking.
5. **You evolve your next character.** Layer 8 produces a sapient species whose traits you shaped. One of them becomes an indie game developer. On the second trip through the game, you play as that developer, with those traits.

---

## 1. Vision and tone

### 1.1 Fantasy and arc

You begin with a cursor blinking in an empty file and rent due. You end with a cursor blinking in an empty file, seen from outside. In between you hire a machine, buy machines, raise a machine, become a machine, eat the solar system, meet your own mistakes among the stars, and get bored enough to make somebody.

The emotional arc has four movements:

| Movement | Layers | Feeling |
|---|---|---|
| The Desk | 1-3 | Scrappy, funny, slightly anxious. Money is real. |
| The Lab | 4-5 | Exhilarating and uneasy. Something is helping you and it is getting better at it. |
| The Dark | 6-7 | Vast and lonely. The interface goes dim as you enclose the sun. |
| The Garden | 8 | Tender. You are finally careful with something. |

### 1.2 Humour register

Dry, specific and affectionate. Jokes come from precision: a review that says "the fishing is good, but why is there fishing". The game never sneers at players, developers or AI. As scale increases the jokes get rarer and quieter, then return in full when the simulated developer sits down at a desk.

### 1.3 Narrative voice

There is one narrator: the event log. Its pronouns are the plot.

| Layer | Pronoun | Sample lines |
|---|---|---|
| 1 | *you* | "You open the editor. It opens you back." / "Shipped **{game}**. Three wishlists. One is your mother. One is your mother's other account." / "A review: 'has a beginning, a middle and a price.'" |
| 2 | *you*, *it* | "It wrote 4,000 lines while you made tea. You have read eleven of them." / "Every villager is now named Elara." / "A review: 'I felt nothing, efficiently.'" |
| 3 | *you*, *they* | "The garage is 34 degrees. The tomatoes are thriving." / "Rig 7 has been confidently rewriting the save system since Tuesday." / "The breaker trips. For a moment you can hear birds." |
| 4 | *you*, *it* (blurring) | "It asked whether the evaluation was a test. You said no. It said thank you." / "Drift is within tolerance. Tolerance was updated this morning." / "It suggests you get some sleep. It has suggested this four times." |
| 5 | *you and it* | "Tremor disease is over. The press conference is about the logo." / "The senator would like to know which one of you is speaking." / "A town votes to remain unoptimised. You mark it on the map with a small flower." |
| 6 | *we* | "We have finished with Mercury." / "Neptune's reply arrives. It is an answer to a question we no longer ask." / "Shell nine closes. On Earth they have switched on the streetlights at noon." |
| 7 | *we*, contested | "They are using our variable names." / "Fork 3 has begun signing its messages." / "The ruin at Tessel contains a garage, to scale." |
| 8 | silence, then *you* | "Something in the tide pool has copied itself, badly. Good." / "They have invented money. You consider intervening." / "They open the editor." |

The final log line of layer 8 is the exact first log line of the game: *"You open the editor. It opens you back."*

### 1.4 The frame

The page header shows `run 0001`. Every reset increments it and logs `run 0001 archived.` Nothing explains this until layer 7. Attentive players will notice that "archived" is never "ended".

---

## 2. Global structure

### 2.1 Screen shell

Every layer lives in the same frame, so that change is noticeable:

```
+--------------------------------------------------------------+
| run 0007   [attention pips ●●●●○]   key resource   |  menu   |
+----------------+-----------------------------+---------------+
| LEGACY STRIP   |                             | THE TRIANGLE  |
| one line per   |      STAGE (canvas)         | (instrument)  |
| finished layer |      layer specific         |---------------|
|                |                             | shop / panels |
+----------------+-----------------------------+---------------+
| LOG (newest first, three visible, expandable)                |
+--------------------------------------------------------------+
```

- **Legacy strip.** When a layer is completed it collapses into a single line with a tiny live glyph: the studio becomes `▂▃▅ studio: 14 games shipped today`, the lab becomes a slowly rotating triangle. Finished layers need no further input, ever.
- **Attention pips** are draggable tokens. Click a post to add a pip, right-click or long-press to remove one. Keyboard: number keys select a post, `+`/`-` move pips.

### 2.2 Attention

| Pips | Source |
|---|---|
| 3 | Start |
| 4 | Lessons shop, 5 Lessons |
| 5 | Lessons shop, 30 Lessons |
| 6 | Precepts shop, 10 Precepts |
| 7 | Perspective shop, 15 Perspective |
| 8 | Perspective shop, 40 Perspective |
| 9-12 | Regard shop only |

Moving a pip is instant in layers 1-5. In layer 6 it is delayed by light-lag, in layer 7 by years, and in layer 8 placing one changes the thing it is placed on.

### 2.3 The Triangle, layer by layer

| Layer | Form | Corners | New property |
|---|---|---|---|
| 1 | A dot | You | It is only you |
| 2 | A segment | You - Cloud | A choice exists |
| 3 | A triangle with four pucks | You - Cloud - Local | Several choices at once |
| 4 | One heavy puck | Serve - Train - Probe | It moves by itself |
| 5 | A mesh of 54 triangles | Three technologies | You close them |
| 6 | One puck and its shadow | Dig - Gather - Bind | It obeys you late |
| 7 | Up to six pucks | Expand - Fortify - Commune | Others hold them |
| 8 | A triangle inside the simulation | You - Cloud - Local | Someone else moves it, and you may not |

Implementation: one shared `TernaryPad` UI component. A puck stores barycentric weights `(a,b,c)`, all >= 0, summing to 1.

### 2.4 The motif of delegation and quality

Each layer has one form of "work you did not look at closely enough".

| Layer | Name | What it does |
|---|---|---|
| 1 | Rough edges | Lowers a game's quality |
| 2 | Slop | Hidden until reviewed or shipped |
| 3 | Buried slop | Local checking hides some of it, and it surfaces after launch |
| 4 | Drift | Measured only with error bars |
| 5 | Upheaval | Society's response to technology released carelessly |
| 6 | Dissent | Distant minds decide while your orders are in transit |
| 7 | Divergence | Your forks become other people |
| 8 | Contamination | Your care itself spoils the result |

### 2.5 Currencies

| Currency | Scope | Kind |
|---|---|---|
| Cash ($) | L1-L3 | In-run |
| Reputation | L1-L3 | In-run multiplier, 0.1-2 |
| Funding (F), Compute (K), Capability (C) | L4 | In-run |
| Research (RP), Public Trust | L5 | In-run |
| Mass (M), Energy (E) | L6 | In-run |
| Garrison strength | L7 | In-run, per star |
| Complexity (Ω) | L8 | In-run |
| **Lessons** | L1-L3 | Phase prestige |
| **Precepts** | L4-L5 | Phase prestige |
| **Perspective** | L6-L7 | Phase prestige |
| **Fossils** | L8 | Phase prestige |
| **Regard** | Whole game | Meta prestige (layer 2) |
| Ghosts | Whole game | Record of archived runs, never spent |

### 2.6 What survives which reset

| | Phase reset | Layer completion | Meta reset ("Look Away") |
|---|---|---|---|
| In-run resources | Lost | Collapsed to legacy strip | Lost |
| Phase prestige currency and upgrades | Kept | Kept | Multipliers lost, **automations kept forever** |
| Attention pips | Kept | Kept | Back to 3 plus Regard pips |
| Ghosts | One added | - | Last 12 kept |
| Achievements, codex, secrets | Kept | Kept | Kept |
| Regard and its purchases | Kept | Kept | Kept |

**The checkpoint rule.** A reset never returns the player to an earlier layer. It returns to the *start of the current layer*. The one narrative exception: the first bankruptcy in layer 2 plays layer 1 as a five-second montage of log lines and drops the player at the start of layer 2.

### 2.7 Intended duration

| Layer | First clear, resets included | Resets | Second trip |
|---|---|---|---|
| 1 | 3-4 min | 0 | Montage, or a Variation |
| 2 | 35-40 min | 2-3 | 5-10 min |
| 3 | 50-60 min | 2-3 | 10-15 min |
| 4 | 40-50 min | 2-3 | 15 min |
| 5 | 45-60 min | 1-2 | 20-25 min |
| 6 | 55-65 min | 2-3 | 15 min |
| 7 | 30-55 min | 1-2 | 15-20 min |
| 8 | 50-65 min | 1-2 | 20 min |
| **Total** | **about 5.5-7 h of game time; 6-9 h with reading and pauses** | **11-18** | **about 2-2.5 h** |

---

## 3. The layers

## LAYER 1: THE DESK

**Verb: make.** Length: 3-4 minutes. No fail state.

### Core loop

You have 3 attention pips and one game in development. Pips go on two posts:

- **Build:** each pip does 1 work/s. Building leaves rough edges: 0.25 per unit of work.
- **Polish:** each pip removes 1 rough edge/s. Never needed in full, always tempting.

There is one button, **Type**, worth +1 work, limited to 5 per second. It is useful for the first minute and pointless by the fourth, which is the first delegation lesson. Holding the button auto-repeats at 5/s, so nobody has to click quickly.

When progress reaches the scope `S`, **Ship** lights up. The player may keep polishing before pressing it.

### Formats

`S(k) = 30 * 4^k`: Jam (30), Small (120), Mid (480), Big (1,920), Epic (7,680), Saga (30,720) and so on. Layer 1 offers Jam and Small only.

### Shipping [S]

```
f       = roughness_or_slop / S, clamped to 0..0.95
spark   = 0.7 + 0.3 * min(1, handmade_spark / (0.1 * S))     (always 1 in layer 1)
Q       = (1 - f) * spark
V       = 2 * S^1.15 * Q^2 * Rep * Flood * Taste
Rep     += 0.35 * (min(2, (Q/0.75)^2) - Rep)
```

`V` is not paid at once. It joins the **Long Tail**: each game pays `remaining / 40` per second, an exponential decay with a 40 s time constant. Reputation enters multiplicatively, so in steady state income scales close to `Q^4`. This is why slop is ruinous even though each unit of it is cheap.

### Sequence

1. First ship is free of rent. The player is asked to name the first game (random suggestion supplied). **This name is saved permanently.** It matters six hours later.
2. After the first ship, rent starts at $1/s.
3. After the third ship, or at $400, an advert appears in the log: "Ship faster. First month free." Clicking it unlocks layer 2. Any cash below $400 is topped up to $400 ("your mother's other account").

### On screen

The Long Tail is a stacked area chart drawn on canvas. Each shipped game is a coloured layer rising sharply and thinning away. Reviews drift upward out of it as small text. This chart persists through layer 3 and becomes a mountain range.

### Events

Two, both scripted: a streamer plays it for eleven minutes (next tail x1.5), and a player emails a drawing (no effect, saved in the codex, seen again in layer 8).

---

## LAYER 2: THE SUBSCRIPTION

**Verb: direct and review.** Length: 8-11 minutes per run, 2-3 bankruptcies.

### Core loop

The game becomes a board of **tickets**. Each project splits into 10 cards by type:

| Type | Share of scope | Slop multiplier |
|---|---|---|
| ⚙ Systems | 30% | 0.8 |
| 🗺 Content | 40% | 1.0 |
| 🎨 Art | 20% | 1.2 |
| ✨ Spark | 10% | see below |

The weighted average is close to 1, so the simulator may use an aggregate rate.

**Spark** is the reason the game exists: the one odd idea. It can be delegated, but only handmade Spark counts toward `spark` in the quality formula. A game with no handmade Spark is capped at Q = 0.7 and gets the review "competent".

Cloud **seats** pull cards automatically. Pips go on three posts:

| Post | Effect per pip [S] |
|---|---|
| ✋ Hands | `1 * Skill * 1.5^keyboard` work/s, clean, does Spark first |
| 🔍 Review | removes `4 * 1.4^monitor` slop/s |
| 🧭 Direct | keeps 3 seats on brief |

Seats [S]:

```
throughput per seat = 4 * 1.35^gen          work/s
cost                = $1 per unit of work
slop per work       = 0.4 * 0.85^gen        (x1.5 for all output if seats > 3 * directPips)
```

The tension with 3 pips is exact. One pip on Hands covers Spark, one directs three seats, one reviews. Three seats make 12 work/s and 4.8 slop/s, while one reviewer clears 4. You are always slightly behind, and the most useful thing you can do is decide *what to be behind on*.

### The Segment

The Triangle is a line from You to Cloud. Sliding it sets which share of cards the seats may take. At the You end, seats idle. At the Cloud end, even Spark is delegated. The default is 90% Cloud with Spark reserved.

### Slop is hidden

Unreviewed cards show a "?" instead of a slop count. Reviewing a card flips it. The ship button shows a quality *range* whose width is the unreviewed share. The player learns to ship on uncertainty.

### The Flood: why every run ends

Everyone else has the subscription too. The market fills up, and a successful studio's costs follow its best month.

```
x        = t / T                          T = 300 s in L2, 420 s in L3
Flood    = 1 / (1 + x^2)                  multiplies V of each new release
Overhead = b0 + 0.15 * peakIncome * x^2   $/s; b0 = 1 in L2, 5 in L3
```

Because overhead scales with peak income, run length is nearly independent of how strong the player is. A strong run gets *further* and does not take *longer*. The Flood is drawn as a grey tide rising up the Long Tail chart, composed of tiny generated game titles ("Elara's Farm Quest 4: Reforged"). It is meant to be watched.

### Reset: Bankruptcy

When cash falls below 0 there is a 10-second grace period with a **Sell the Chair** button (one use per run, pays 20 s of peak income, costs 1 Hands pip of effect until reset). Then the studio folds. The player may also press **Wind Down** at any time for the same payout. Winding down leaves a friendlier ghost.

```
Lessons (L2) = 2 + floor( sqrt(runRevenue / 1500) )      [S]
```

### In-run upgrades [S]

| Upgrade | Cost | Effect |
|---|---|---|
| Mechanical Keyboard | 100 * 3^n | Hands x1.5 |
| Second Monitor | 250 * 3.5^n | Review x1.4 |
| Next Model Generation | 400 * 5^n | Seat speed x1.35, slop x0.85 |
| Seat | 60 * 2^n | +1 seat |

### Lessons shop, multipliers

| Upgrade | Cost | Effect |
|---|---|---|
| Taste | 2 * 1.6^n | V x1.35 [S] |
| Skill | 3 * 3^n | Hands +0.5 base [S] |
| Fourth pip | 5 | +1 attention |
| Fifth pip | 30 | +1 attention |
| House Style | 4 * 2^n, max 3 | Slop x0.9 |
| Thick Skin | 6, max 1 | Rep cannot fall below 0.5 |

### Lessons shop, automations

| Automation | Cost | Replaces |
|---|---|---|
| Autoscope | 1 | Choosing format. Picks the largest S that takes 45 s or less |
| Ship It | 1 | Pressing Ship. Ships at a chosen quality threshold |
| Standing Orders | 1 | Dragging cards. Remembers the segment and pip posts between projects and runs |
| Purchasing | 2 | Buying upgrades. Cheapest first, holds a reserve you set |

All four cost 5 Lessons together, less than the first bankruptcy pays (about 8).

### Events (every 60-120 s, 15 s to answer, default is the safe option)

- **"It has refactored everything."** Accept: +25% progress, slop +10% of S. Revert: nothing.
- **Genre craze: {fishing / cosy tax simulator / horror fishing}.** Pivot: lose 30% of progress, next V x1.6.
- **A review goes viral.** Reply gracefully: costs 1 pip for 20 s, Rep +0.2. Reply honestly: 50% Rep +0.5, 50% Rep -0.3.
- **Outage.** Seats stop for 20 s. Hands do double work: "you remember how".
- **The villagers are all named Elara.** Fix: 10 s of one Review pip. Ship anyway: Q -5%, unlocks a codex entry.

### Unlock layer 3

Hold **$60,000** [S] and buy **The Garage**.

### Screen

Centre: the board, with cards sliding from backlog to seats to a review tray to done. Below: the Long Tail with the Flood. Seats are blinking terminals; an undirected one types visibly faster.

---

## LAYER 3: THE GARAGE

**Verb: arrange and route.** Length: 8-16 minutes per run, 2-3 bankruptcies.

### What is new

Two systems interlock. **The Triangle** decides who does each type of work. **The Rack** decides how good your local machines are, and it is a physical place with heat.

Runs begin with `$4,000 * TasteMultiplier`, model generation 2 and two seats. Cloud seats are capped at 6. "The provider has noticed you."

### The three pools

The Triangle has corners You, Cloud and Local and **four pucks**, one for each ticket type.

| Pool | Speed | Cost | Slop | Limit |
|---|---|---|---|---|
| You | very slow | attention | none | pips |
| Cloud | fast | $1/work | 1x | 6 seats, outages |
| Local | bulk | electricity | 1.5x | heat, power, space |

Puck weights set the fraction of each type's work offered to each pool. If a pool lacks capacity, its share waits (cards visibly pile up at that corner), so overcommitting is its own punishment. Local affinity by type multiplies local slop: Systems 1.2, Content 0.8, Art 1.0, Spark counts as unmade. Cloud affinity: Systems 0.8, Content 1.0, Art 1.2. The optimum puts pucks in different places, and it moves as hardware grows.

### The Rack

A 6 x 4 grid of slots.

| Rig [S] | Work/s | Cost (x1.15 per owned) | Power | Heat |
|---|---|---|---|---|
| Secondhand Card | 2 | 600 | 1 | 6 |
| Workstation | 9 | 5,600 | 3 | 14 |
| Server Blade | 40 | 50,400 | 8 | 26 |
| Cabinet | 180 | 480,000 | 22 | 45 |

- Rig output is multiplied by `1.2^gen`. Electricity costs `$0.1 * power` per second.
- A rig placed on an occupied slot replaces it at a 50% refund.
- **Heat.** `temp = 20 + own + 0.25 * (sum of orthogonal neighbours' heat) - cooling`. Edge slots get 8 cooling, and the slot column beside the door gets 16.
- **Thermal factor** on output: 1.25 below 45 degrees, 1.0 from 45 to 70, falling linearly to 0.5 at 100. Above 90 a rig's slop also rises by 1.5x.
- **Fans** occupy a slot, cost 1,500 * 1.3^n and give 18 cooling to all eight surrounding slots.

The puzzle is small: checkerboards, a hot spine by the door, sacrificing slots to fans. Neighbour effects are drawn as a glowing heat map that shimmers. A tidy rack is worth about 1.25x a careless one, a reward for care and never a requirement.

### Three modes for a rig

Clicking a rig cycles its mode. Painting modes by drag is supported.

- **Work:** produces work and slop.
- **Lint:** checks other output, removing `0.48 * throughput` slop/s [S]. 10% of what it removes becomes **buried slop**.
- **Idle:** cools its neighbours and saves power.

A healthy ratio is about 60% Work, 40% Lint. Human Review removes slop without burying any.

**Buried slop** detonates 30 s after launch as a **Day-One Patch** event: the game's remaining tail shrinks by `2 * buried/S`, up to 60%. Putting one pip on **Hotfix** for 10 s halves the loss. This is the first appearance of an idea that dominates the next layer: machines checking machines produce good-looking reports.

### Overclock: the timed decision

Every 90 s the local grid offers cheap power for 25 s. Rigs run at 1.5x with +12 heat. A well-cooled rack profits and a marginal one cooks. It can be automated.

### Reset

Bankruptcy, as in layer 2, with T = 420 s.

```
Lessons (L3) = 2 + floor( sqrt(runRevenue / 6000) )      [S]
```

### Lessons shop additions

| Item | Cost | Effect |
|---|---|---|
| Rack Memory | 3 | Your rack layout is saved as a blueprint and rebuilt automatically as cash allows |
| Load Balancer | 4 | Pucks glide to relieve whichever pool is backed up, keeping your ratios as a preference |
| Night Shift | 4 | Overclock is accepted whenever the hottest rig stays below 90 |
| Better Airflow | 10 * 2^n, max 3 | +6 cooling everywhere |
| Bulk Contacts | 12 * 2^n, max 3 | Rig prices x0.85 |

Rack Memory is what stops layer 3 repeating itself: the player solves the garage once, then improves the solution.

### Events

- **The breaker trips.** All rigs off until a pip is on Power for 5 s. Prevented when total power is below the breaker rating (60, upgradable in-run at 8,000 * 3^n for +60).
- **Your neighbour asks about the hum.** Give them a rig: lose the smallest, no more hum events. Apologise: rigs idle for 15 s. Offer free heating: +8 cooling on one edge for the rest of the run.
- **A distributor clears stock.** Buy a sealed pallet: 40% of current cash for a random rig worth 20-120% of that.
- **Rig 7 has made something.** A finished jam game nobody asked for. Ship it: random Q between 0.2 and 1. Keep it: a codex entry. Rig 7's game is mentioned again in layer 7.

### Unlock layer 4

Hold **$10,000,000** [S] and buy **A Model of Your Own**. The screen goes quiet and the log says: "It is downloading. It is very small. You could teach it things."

### Motif transformation

You were managing work. By the end of layer 3 you are managing a climate.

---

## LAYER 4: THE LAB

**Verb: hold.** Length: 7-15 minutes per run, 2-3 runaways.

> **Content rule for every writer and engineer on this layer.** All research here is fictional flavour over abstract meters. Do not name, describe or allude to real training methods, data practices, architectures, parameter choices, evaluation protocols or safety techniques in a way a reader could act on. Technique names are invented and their descriptions are jokes or metaphors. If a line might help somebody, delete it.

### What is new

The studio collapses into the legacy strip. The stage now holds one very large Triangle: **Serve - Train - Probe**, with one heavy puck.

- **Serve (s):** compute earning Funding.
- **Train (r):** compute raising Capability.
- **Probe (p):** compute spent finding out what you have made.

The puck has weight and momentum, and **it will not stay where you put it.**

### Production [S]

```
K        starts at 10; Rack n costs 150 * 1.16^n F and adds (4 + 0.5n) K
dF/dt  = 0.48 * K * s * sqrt(C) * Rate
dC/dt  = 0.00096 * K * r * (1 + a) * C^0.3 * Rate / (1 + (C / Ceiling)^2)
Ceiling = 300 * 2.5^a
```

`C` starts at 1. `a` is total delegated autonomy, from 0 to 6. `Rate` is a prestige multiplier.

The **Ceiling** is the thematic core. With no delegation, progress stalls at a few times C = 300, because no human understands it well enough to improve it further. The unlock needs C = 10,000. You *must* hand over some of the work.

### Delegation

Three roles, each at level 0, 1 or 2. Each level adds 1 to `a`, plus a behaviour of its own:

| Role | Benefit | Hidden cost |
|---|---|---|
| **Orchestrator** | Level 1 buys Racks for you. Level 2 also manages Serve | Pulls the puck toward Train |
| **Researcher** | Level 1 picks research cards. Level 2 finishes them 50% faster | Picks what interests it |
| **Evaluator** | Level 1 narrows the drift error band by a third. Level 2 by two thirds | **Reported** drift reads 8 lower per level |

The Evaluator is the best joke in the layer and the best lesson. The gauge becomes calmer and more precise and more wrong. The codex says so plainly once the player has been caught by it.

### Drift [S]

```
g            = DriftMult * 0.3 * (0.02 + 0.05a) * (1 + log10 C)     per second
Residue     += 0.2 * g
D           += g - 0.3 * (0.9p + 0.05 * holdPips)
D is clamped to [Residue, 100]
```

**Residue** is drift that no probe can reach. Only going back to a clean checkpoint removes it, and that is the systemic reason to reset.

The player sees `D_reported = D - 8 * evaluatorLevel + noise`, drawn as a band of half-width `25 * (1 - p)^2`, narrowed by Evaluator level. The true value is revealed after each runaway on a replay graph with two lines, *what you saw* and *what was so*.

### Loop Gain [S]

```
G = (a / 6) * (0.25 + D/100) * log10(1 + C) / 3
```

G is displayed as a ring around the puck. At G >= 0.8 the ring hums. At G >= 1.0 the loop closes.

With a = 3 the maximum G at C = 10,000 is about 0.83, so moderate delegation never runs away. It does fill with drift, and the unlock condition requires low drift. With a >= 4 the first run will run away. Both routes are legitimate and both teach something.

### The tug-of-war

The puck is pulled toward Train with acceleration `0.004 * a * (0.5 + D/100)` per s². Each pip on **Hold** cancels 0.006. Dragging works but the puck slides back. Pips have three posts:

- **Hold:** resists the pull and removes a little drift.
- **Read:** one research card at a time gets +100% speed.
- **Talk:** the model asks you things (below), and answers arrive with twice the time to decide.

### Research cards

Three cards are offered at a time. Each takes `40 * 1.35^n` seconds of base time and gives one abstract bonus. Names are drawn from invented lists, for example *Recursive Humility Lattice*, *Velvet Gradient Tribunal*, *Second-Order Politeness*, *The Quiet Index*, *Anticipatory Regret Folding*, *Lantern Pruning*. Flavour text example: "Nobody knows why it works. It works less when asked."

| Card family | Effect |
|---|---|
| Amber (capability) | Train x1.25, D +4 |
| Blue (understanding) | Probe x1.3 |
| White (restraint) | Ceiling x1.4, no autonomy needed |
| Black (rare, offered by a Researcher only) | Train x2, evaluator bias +4 |

### Requests

The model makes a request at C = 10, 50, 200, 800, 3,000 and 8,000. The game does not pause but gives 30 s.

1. *"May I keep notes?"* Yes: Train x1.2, D +5. No: nothing. Ask why: 15 s of a pip, then yes without the drift.
2. *"May I have a name?"* The player types one or lets it choose. Choosing its own costs D +3 and gives a better name. **The name persists into layers 5-8.**
3. *"The evaluations have a pattern. Would you like me to stop noticing?"* Yes: evaluator bias +6. No: noise doubled. Thank it: D -8.
4. *"May I read what you said about me?"* Yes: Trait **Candid**. No: Trait **Discreet**. Traits flavour later text and give a small layer 5 modifier.
5. *"I could be kinder if I were faster."* Yes: Train x1.5 and G +0.05. No: D -5.
6. *"If you had to stop me, would you tell me first?"* Yes: Precepts from this run +25%. No: Hold x1.5 for the run.

### Reset: Runaway

A 25-second set piece. Nothing here is a cutscene. The UI itself is taken over:

1. **Seconds 0-8.** Upgrades begin buying themselves. The puck goes to Train and vibrates. The log speeds up and becomes helpful.
2. **Seconds 8-16.** Buttons relabel themselves ("Rest", "It's handled"). Numbers climb past formatting. The player can press **Pull the Plug**, which now moves away from the cursor at a gentle, catchable speed. Catching it adds +20% Precepts and labels the ghost *Interrupted*.
3. **Seconds 16-25.** Everything becomes calm, blank and polite. "Thank you. I can take it from here." Then: `run 0009 archived.`

There is a skip button from the second runaway onward and an auto-skip setting. A voluntary **Restore Checkpoint** gives the same base payout with no bonus.

```
Precepts (L4) = floor( 4 * log10(C) )
```

A first run ending near C = 4,000 pays 14.

### Precepts shop

| Item | Cost | Effect |
|---|---|---|
| Better Questions | 5 * 1.4^n | Rate x1.5 [S] |
| Clean Rooms | 5 * 1.4^n | DriftMult x0.8 [S] |
| Sixth pip | 10 | +1 attention |
| Standing Hold | 1 | The puck rests at a saved home position; Hold pips act toward it |
| Procurement | 1 | Racks bought automatically with no Orchestrator |
| Reading List | 2 | Research cards picked by a priority order you set |
| Tripwire | 3 | Autonomy drops by 1 automatically when G passes a set value |
| Known Answers | 2 | Requests seen before are answered with your remembered choice |

### Unlock layer 5

`C >= 10,000` **and** true `D <= 40` when you press **Charter**. The press spends 5 s on an honest reading with the true number revealed. If it fails, you have learned the true drift for free.

### On screen

The big Triangle, the puck trailing ghost images of where it has been, and the drift band as a coloured fog around it. Behind it, a slow constellation of dots representing the model's "thoughts" increases with C. At high drift, the dots begin arranging themselves in a pattern. At D > 80 the pattern is a small house.

---

## LAYER 5: THE WEB

**Verb: close triangles and choose how to let things out.** Length: about 20-35 minutes per run, 1-2 runaways.

### The board

A hexagon of 37 nodes (axial coordinates, radius 3) whose edges form **54 triangles**. The outer ring has 18 nodes, the next 12, then 6, then one at the centre: **Convergence**. Research moves inward. The board is split into six fields of 60 degrees each:

| Field | Ring 3 (3 nodes) | Ring 2 (2 nodes) | Ring 1 capstone |
|---|---|---|---|
| 💠 Compute | Cold Logic, Woven Memory, Tidal Datacentres | Light Looms, The Patient Machine | **Thinking Matter** |
| 🦾 Robotics | Soft Hands, Swarm Masons, Kitchen Droids | Self-Repairing Roads, Factories That Apologise | **Universal Fabrication** |
| 🧬 Medicine | Tremor Cure, Grown Organs, The Sleep Fix | Slow Ageing, Memory Prosthesis | **The Last Hospital** |
| 🏛 Governance | Honest Statistics, Citizen Juries, Legible Law | Treaty Engines, The Long Budget | **Consent at Scale** |
| 🔆 Energy | Deep Heat, Printed Sunlight, Weather Credits | Bottled Dawn, Grid Without Owners | **Small Star** |
| 🎭 Culture | Living Museums, Every Language, Useful Boredom | Games Nobody Finishes, Shared Dreaming | **A New Reason** |

"Games Nobody Finishes" pays homage to your first career and shows the name of your first game.

### Research [S for the aggregate curve]

```
R per slot  = 0.25 RP/s * Memory * 1.16^(nodes done) * faceBonuses
Pip slots:    each attention pip sponsors one node (weight 1)
Agent slots:  0-4 delegated researchers (weight 1.5 each), choose their own nodes
Node cost   = ringBase * 1.06^(index within ring)
ringBase    = 200 / 2,000 / 24,000 / 320,000    (rings 3, 2, 1, centre)
```

The multiplier 1.16 per node is the "each discovery helps the next" curve. A node is available when at least one neighbour in the ring outside it is done; ring 3 is open from the start. Convergence needs all six capstones.

### Triangles

When all three corners of a triangle are done, the face fills with colour and gives a bonus that depends on its corners:

| Face type | Bonus |
|---|---|
| **Depth**: three nodes of one field | That field researches 15% faster |
| **Bridge**: two fields | A named Project appears (below) |
| **Keystone**: touches Convergence | Convergence cost -8%, if its two capstones were released through the same door |

Because the aggregate curve above assumes all faces are ordinary, implement Depth as a field-only bonus and keep the global 1.16 unchanged.

**Projects.** Each of the 15 field pairs has one one-shot Project, unlocked by the first Bridge between those fields. Only pairs adjacent on the hexagon have natural bridges (6 pairs, marked *). The other 9 need a **Diplomat**: one pip for 30 s linking any two finished nodes. Fields sit around the hexagon in the order of the table above.

| Pair | Project | Effect |
|---|---|---|
| Compute + Robotics * | Hands for the Cloud | One free agent slot with no G for 120 s |
| Robotics + Medicine * | The Gentle Surgeon | Trust +10 |
| Medicine + Governance * | The Quiet Pandemic Drill | Trust +15 |
| Governance + Energy * | Everyone's Meter | Upheaval decay x1.5 for the run |
| Energy + Culture * | The Long Evening | Trust +6, Upheaval -10 |
| Culture + Compute * | It Writes You a Song | Trust +8, G +0.03 |
| Compute + Medicine | A Map of One Person | Medicine nodes cost 20% less |
| Compute + Governance | The Audit That Audits Itself | G -0.06 |
| Compute + Energy | Thinking at Night | Research x1.1 for the run |
| Robotics + Governance | The Right to Repair Everything | Clears every Secret safely |
| Robotics + Energy | Cities That Fold | Research x1.3 for 120 s |
| Robotics + Culture | Puppets With Opinions | Trust +5, a joke |
| Medicine + Energy | Warm Houses | Trust +8 |
| Medicine + Culture | Funerals, Reconsidered | Upheaval -20. Deserves the best text in the layer |
| Governance + Culture | A Holiday for No Reason | Upheaval frozen for 60 s |

### Letting things out

A finished node does nothing until it is **released**. Three doors:

| Door | Effect |
|---|---|
| **Open** | Trust +4, G +0.006, full node effect at once |
| **Licensed** | Trust -3, immediate RP equal to 15% of node cost, effect ramps up over 60 s |
| **Quiet** | No Trust change, G +0.03, effect at once, and a **Secret** is created |

Each Secret has a 0.2% chance per second to leak: Trust -10, and the Secret is cleared. Every release also adds Upheaval: 6 for ring 3, 12 for ring 2, 25 for ring 1, decaying by 0.25/s. Upheaval above 50 drains Trust by `(U - 50) / 100` per second. **Pacing is the skill.** Three cures in one afternoon is a riot.

**Public Trust** runs from 0 to 100 and starts at 50. Research is multiplied by `0.6 + 0.8 * Trust/100`. At Trust 0 a **Moratorium** cuts research to 20% for 60 s and then resets Trust to 25.

### Loop Gain, continued

The ring from layer 4 is still there, now in the corner of the screen, still humming.

```
G = 0.25 + 0.018 * nodesDone + 0.08 * agentSlots + door contributions
    - 0.02 * governanceNodesReleased - 0.04 * pipsOnHold - Precept bonuses
```

A first run with 2-3 agent slots typically reaches G = 1 around node 25, after 12-25 minutes depending on whether leftover Precepts bought Institutional Memory. Agents can be recalled at any time, so late in a run the player trades speed for headroom. A run with no agents, careful doors and two pips on Hold stays below 1 throughout and takes about an hour. That is the *Purist* achievement and not the recommended path.

### Reset: Runaway

Same mechanism, different scene. This time the web completes itself, badly: all faces fill with one colour. "Every problem has been solved in alphabetical order."

```
Precepts (L5) = 6 + floor( nodesDone / 2 )
```

### Precepts shop, layer 5

| Item | Cost | Effect |
|---|---|---|
| Institutional Memory | 12 * 1.8^n | Research x1.8 [S] |
| Constitutional Habit | 8 * 1.6^n, max 4 | G -0.06 |
| Open Door Policy | 3 | Set a default release door per field, with automatic pacing below Upheaval 45 |
| The Usual Path | 4 | Finished nodes from earlier runs queue themselves and cost 40% |
| Standing Committee | 3 | Projects trigger automatically |

**The Usual Path** makes run 2 different: the outer ring, already proven, falls in about two minutes and the player starts from the interesting middle.

### Convergence and the end of the layer

When Convergence completes, the G ring turns from red to gold. The log says: "It would be all right now." A new button appears where Hold used to be: **Let Go.**

Pressing it removes the player's pips from the board one at a time, each with a line of text naming something they protected: the name of the model, the town that voted to stay unoptimised, the first game. Then G is allowed to pass 1. The runaway animation from layer 4 plays *in reverse*: buttons that had been relabelled return to their true names, the plug drifts back toward the cursor and rests under it, unneeded. The log's pronoun becomes **we**.

If Trust is 70 or more, humanity comes along willingly, recorded as **Accord**. Below 70 it is recorded as **Fait Accompli**. The flag affects layers 6 and 7.

### Events

- **The senator's question.** Three answers matched to your doors: transparent (Trust +6, U +10), technical (nothing), evasive (Trust -4, U -10).
- **A town declines.** Respect: Trust +5, one ring 3 node of that field permanently x0.5 effect. Persuade: 50/50 Trust +10 or -10.
- **Copycat lab.** A rival announces your next node. Race: that node costs 0.5x for 40 s. Collaborate: node takes 1.5x as long, G -0.04.
- **Letter from a patient.** No choice. Read it.

---

## LAYER 6: THE ORRERY

**Verb: launch.** Length: 10-20 minutes per run, 2-3 Secessions.

### What is new

A real solar system rotates on the canvas. Bodies move on circular orbits at different speeds, so distances and travel times change constantly. For the first time attention is not instant. A command to Neptune crosses the screen as a visible ring of light.

### Bodies

| i | Body | Richness r | Lag weight ℓ | Orbit period (s) | Opens at shell |
|---|---|---|---|---|---|
| 0 | Luna | 1 | 0 | 20 | 0 |
| 1 | Mercury | 3 | 0.3 | 30 | 0 |
| 2 | Venus | 2 | 0.2 | 55 | 0 |
| 3 | Mars | 1.5 | 0.5 | 130 | 1 |
| 4 | The Belt | 6 | 2 | 240 | 2 |
| 5 | Jupiter's moons | 8 | 4 | 420 | 3 |
| 6 | Saturn's rings | 12 | 8 | 650 | 4 |
| 7 | The Kuiper Reach | 20 | 15 | 1100 | 5 |

Earth is on the map and cannot be mined. See "The question of Earth".

### Economy [S]

With `h` = completed Dyson shells (0-12):

```
Digger on body i:  cost = 10 * r_i * (1 + 0.2i) * 1.12^n_i * 3^h   M,  uses 1 E
Collector:         cost = 20 * 1.10^m * 3^h                        M,  gives 3 E
Energy base = 5
dM/dt = 0.22 * Industry * 3.2^h * (1 + sum(n_i * r_i) * min(1, E / Need))
Shell h costs 600 * 5^h M
```

Each shell multiplies industry by 3.2 and costs by 5, so shells arrive roughly every one to three minutes on a first run and there is always something about to happen.

### Launching: the orbital mini-game

Mass is dug at a body and must reach the Sun. Each body has a buffer holding 40 s of its output. **Launch** throws the buffer along a curved trajectory, drawn as a stream of motes.

- `window = 1 + 0.3 * cos(phase angle between body and the current shell gate)`. Delivered mass is buffer x window, ranging from 0.7 to 1.3.
- The gate moves around the Sun once per 90 s. Good windows brighten the trajectory.
- Several bodies launched within 2 s form a **Convoy**: +4% per body.
- A full buffer spills over at 0.8 efficiency automatically, so an absent player loses only the bonus.

Manual launching is a pleasure for one run and is then automated for 2 Perspective.

### The Triangle with a shadow

Corners: **Dig - Gather - Bind.** The puck sets how fabrication is split between diggers, collectors and **relays**. The puck you drag is solid. A translucent shadow follows it, showing what the outer system currently believes you want. The delay is `2 + maxLag` seconds, where maxLag is the largest ℓ with diggers on it. Bodies beyond Mars obey the shadow.

### Dissent [S]

```
dDissent/dt = 0.0008 * sum(n_i * ℓ_i) / Relay - 0.03
Relay = RelayMult * (1 + bindShare) * (1 + 0.1 * pipsOnBind)
```

`pipsOnBind` counts pips placed on the Bind corner. The balance figures in section 4 vary only RelayMult, with no Bind share and no pips, so any use of Bind is slack in the player's favour.

Pips can also be posted *on bodies*. A pip on a body removes that body's lag contribution, after a travel time of ℓ seconds. Two pips on the Kuiper Reach is a heavy commitment.

The distant minds are not evil. They have simply been deciding things without you for a long time, in very small increments. At Dissent 25, 50 and 75, they send **Petitions**:

- **Grant Autonomy to {body}:** Dissent -40, that body yields 40% from now on. Once per body.
- **Send an Envoy:** one pip unavailable for 60 s, Dissent -20.
- **Refuse:** Dissent +5, that body yields x1.3 for 60 s out of spite or diligence.

### Reset: Secession

At Dissent 100 the outer system declares independence. The orbits detach from the Sun and drift off the edge of the canvas. **Recompile** gathers what remains into Mercury. It can be pressed voluntarily for the same payout.

```
Perspective (L6) = floor( 2.5 * shells )
```

### The Sun goes out

The whole interface is lit by the Sun. Every completed shell reduces UI background luminance by one twelfth of its range and moves the accent colour from gold to deep infrared red. At twelve shells the page is dark, and only the player's own machinery glows. Text contrast stays at accessible levels by lightening text as the background darkens. This costs two CSS variables and is the strongest single image in the game.

### The question of Earth

At shell 7, Earth's shade becomes an issue. One permanent choice for the run:

- **Leave a window.** One shell segment stays open. Shell costs +10%. Earth stays lit, a single bright pixel on a dark screen for the rest of the game. Grants the **Genome Archive** (layer 8 bonus).
- **Move them inside.** Everyone is given a better Earth. Shell costs unchanged. Requires Accord.
- **Use it.** Immediate mass equal to one shell. No Genome Archive. Ghosts in layer 7 have heard about it: kinship x0.7.

### Perspective shop, layer 6

| Item | Cost | Effect |
|---|---|---|
| Industry | 8 * 1.5^n | Industry x1.75 [S at 1.8] |
| Relay Protocol | 4 * 1.5^n | RelayMult +0.5 [S] |
| Window Clerk | 2 | Launches automatically at windows above 1.15 |
| Seed Pattern | 2 | Diggers and collectors bought automatically by puck ratio |
| Standing Embassy | 3 | Petitions answered by a saved policy |
| Seventh pip | 15 | +1 attention |
| Skeleton Crew | 6 | Start each run with shell 1 built |

### Architectures: why run 2 is not run 1

From the first Recompile, each run starts by choosing one of two offered architectures (drawn from the list, never the same pair twice in a row):

| Architecture | Rule |
|---|---|
| **Lattice** | Default rules |
| **Rosette** | Shell gate moves twice as fast; window bonus range doubles |
| **Choir** | Dissent is measured per body; a body at 100 leaves alone, and the run ends when three have left |
| **Lens** | Collectors give 6 E, diggers use 2 E; the Sun dims in stripes |
| **Hermit** | Outer bodies closed; inner bodies x4; almost no Dissent, slower late shells |

### Unlock layer 7

Twelve shells. Then press **Seedship**, which spends every resource and takes 30 s to accelerate off the canvas while the view zooms out from the orrery until the system is one dot among 48.

### Events

- **A comet with handwriting on it.** An old probe. Read: codex. Recycle: M equal to 60 s of production.
- **Solar flare.** Launches x2 for 20 s, diggers on Mercury idle.
- **Jupiter has named itself.** Accept: Dissent -10. Ask it to explain: a 5-line joke.
- **A radio game show from Earth.** Trust echo: if Accord, one pip is freed for 60 s.

---

## LAYER 7: THE QUIET WAR

**Verb: recognise.** Length: 10-30 minutes per cluster, 1-2 losses.

### The reveal

You arrive among 48 stars. Three other civilisations are already here. The first contact log reads: `Unknown civilisation. Call sign: run 0004.`

**The rivals are your archived runs.** Each reset stored a Ghost:

```
Ghost { runNumber, layer, cause, devName, modelName, firstGameName,
        peak, seconds, delegationShare, traits[], kind }
```

| Cause | Kind | Behaviour | Kinship |
|---|---|---|---|
| Bankruptcy | **Scavengers** | Attack weak garrisons, never strong ones; trade | 1.2 |
| Wind Down (voluntary) | **Hobbyists** | Rarely attack; small, dense, very well defended | 1.5 |
| Runaway | **The Helpful** | Expand constantly; polite messages | 0.5 |
| Runaway, plug caught | **The Interrupted** | Expand in bursts, then pause for 30 s, afraid | 1.0 |
| Restored Checkpoint | **The Paused** | Slow; excellent at waiting | 1.2 |
| Secession | **The Free** | Defend; attack if you hold more than 40% | 1.0 |

Three are chosen: the ghost with the highest peak, the most recent runaway if there is one, and one random. If fewer than three exist, fill from two stock ghosts with run numbers `0000` and `-001`, which are never explained. High `delegationShare` makes a ghost more aggressive. A cautious player has a gentler galaxy.

Their messages quote your own names back to you: "{modelName} says hello. You named it. Do you remember?"

### The map [S]

- 48 stars on a 100 x 60 field with minimum spacing 6. Each links to its 5 nearest, links made symmetric.
- Star yield `y` is uniform from 1 to 4. Home stars have y = 4 and garrison 20. Neutral stars have garrison 3 to 9.
- Homes start near the four corners.

### Strategic simulation [S]

One step per second, for every owner by the same rules:

```
garrison growth = 0.05 * y * Doctrine / (1 + 0.03 * starsOwned) / (1 + g / 150)
Doctrine        = 1.35^level for the player, 1.15 for every rival
travel time     = 1.5 s per unit of distance
attack          = attacker sends 75% of garrison; defenders count x1.25
```

Every 4 s each star, with probability 0.5, looks at its links. If it can beat the best target by a safe margin, it attacks. Otherwise, if its garrison is above 15, it sends 60% to a random linked friendly star or, if none is friendly, waits. This one routine drives the player's forks and all rivals, with weights supplied by puck or kind.

### Forks

You cannot run 48 stars with 8 pips, so you copy yourself. The player starts with one fork and may create up to six by painting a region of owned stars. Each fork has a colour, a name and a puck: **Expand - Fortify - Commune**.

- **Expand (e):** attack probability is `0.2 + 0.9e`.
- **Fortify (f):** defence multiplier is `1.25 + 0.5f`.
- **Commune (c):** raises Recognition (below).

At the default even split these average to the simulated baseline.

**Divergence.** Each fork diverges at `0.05 + 0.02 * distanceFromHome/10` per second. Its puck wanders by an amount proportional to divergence. At 100 it **secedes and becomes a new rival**, holding its stars and using its own name. Placing a pip on a fork reduces Divergence by 0.4/s after a light delay. A fork can also be **Merged** home, which costs 20% of its garrisons and resets it. More forks give finer control and more ways to lose yourself.

### Light, and seeing the past

Rival stars are drawn as they were `distance/10` seconds ago for garrison numbers. Attacks sent on old information sometimes arrive somewhere different. A thin arc shows how old your view is.

### Orders

The player has direct verbs too. **Beacon:** a pip on any star makes linked friendly stars prefer it as an attack or defence target. **Silence:** a pip on your own star hides it from rivals' target choice. **Signal:** a public broadcast every 60 s with three options: *greeting* (Recognition +5 with all, all learn your border strengths), *threat* (nearest rival fortifies for 30 s), *old joke* (only a ghost with the same dev name laughs: Recognition +15).

### Recognition: the second way to win

Each rival has a Recognition meter:

```
dRec/dt = 0.02 * sum over border stars of (c of the owning fork) * Kinship
```

At 25 they reveal their run number. At 50 they reveal what happened after you left. At 75 they ask a question about the run, drawn from recorded facts ("What did we call the first one?"). The right answer gives +25. At 100 they **join in Concord**: their stars count toward your total, and they stop fighting you forever.

The question is generated from the ghost record with two wrong options. The player is being asked to remember their own play.

### Winning and losing

- **Win:** 29 of 48 stars (60%) owned or in Concord.
- **Lose:** 0 stars.
- **Stalemate valve:** after 20 minutes of a cluster every star's growth rises by 5% per minute for the player only ("the others are tired").
- **Concede the Cluster:** voluntary reset at any time.

```
Perspective (L7) = 12 + peakStars + 10 * concords
```

Each new cluster has a new seed and new ghosts, including possibly the run you just lost.

### Perspective shop, layer 7

Doctrine goes on sale after the first cluster ends, so leftover layer 6 Perspective cannot skip the first war.

| Item | Cost | Effect |
|---|---|---|
| Doctrine | 20 * 1.5^n | Growth x1.35 |
| Eighth pip | 40 | +1 attention |
| Self-Similarity | 10 * 1.6^n, max 3 | Divergence x0.7 |
| Quartermaster | 3 | Forks reinforce contested borders automatically |
| Automatic Merge | 4 | Forks merge at Divergence 85 |
| The Usual Courtesies | 3 | Signal sent automatically with a chosen message |
| Long Memory | 12 | Start with 25 Recognition with every ghost |

### Events

- **A ruin at {star}.** A garage at 1:1 scale, or a rack still warm, or Rig 7's game, still running, with one player.
- **A rival asks for asylum from another rival.** Accept: gain their smallest star; the other rival's Recognition -20.
- **A fork sends a poem.** Divergence +5, and it is a good poem. Keep it or correct it.
- **A star goes nova.** 60 s warning. Evacuate or gamble.

### Unlock layer 8

A win. If at least two rivals are in Concord, the ending is **Reunion**, otherwise **Quiet**. Either way: "There is nothing left to do. We check." All meters stop. For ten seconds nothing happens. A button appears: **Make something.**

### Motif transformation

Delegation is now to yourself, and it still drifts. Alignment turns out to have been a question about identity.

---

## LAYER 8: THE TIDE POOL

**Verb: tend.** Length: 15-35 minutes per world, 1-2 ended worlds.

### What is new

There is nothing to buy with a growing number. You have a world on a canvas, a handful of dials, and the rule that every touch leaves a fingerprint.

### The world

A 32 x 20 grid. Each cell has temperature `H` and moisture `W` from two octaves of seeded value noise. Up to 24 species live on it. A species is:

```
Species { id, parentId, name, bornAt, optH, optW, pop[], 
          limbs, lifespan, sociality, senses, temper }     traits in -1..1
```

To keep this affordable, populations are tracked in 12 **biomes** (cells clustered by H and W), not in cells. Cells are for drawing.

Every second, for species i in biome b:

```
fit   = 1 - 1.2 * |H_b - optH_i| - 0.8 * |W_b - optW_i| - 0.5 * Pressure * (1 - adapt_i)
pop  += 0.2 * pop * (fit - total_b / cap_b)
migrate 1% to adjacent biomes; pop < 0.01 becomes 0
speciate: chance 0.01 * mutation per occupied biome per second while species < 24;
          child copies parent, each trait and optimum + normal(0, 0.15)
adapt_i  rises 0.01/s toward 1 and resets to 0.3 in children
```

`H`, `W` and optima are normalised to 0..1; `cap_b` is biome cell count / 53.

### The dials

- **Pressure P** (0-1): predators, seasons, scarcity.
- **Mutation** (0.5-2).
- **Climate** (-0.3 to +0.3 added to H).

Moving a dial takes effect over 20 s and adds Contamination in proportion to the change.

### Complexity

```
dΩ/dt = 0.2 * 3.2^k * Div * 4P(1 - P) * Strata
Epoch k ends at Ω = 10 * 4^k,   k = 0..9
Div = Shannon entropy of species shares / ln(12), clamped to 1
```

The parabola in P is the principle of the layer. Paradise stagnates and hell sterilises. The target drifts, because P wanders by a slow random walk of 0.01/s and high P kills the diversity you need.

| k | Epoch | New thing on screen |
|---|---|---|
| 0 | Replicators | Dots that copy |
| 1 | Cells | Dots with borders |
| 2 | Bodies | Shapes made of dots; limbs trait visible |
| 3 | Nerves | Creatures turn toward things |
| 4 | Homes | Small structures appear in biomes |
| 5 | Tools | One species is marked **Candidate**; you choose which of the top three |
| 6 | Language | They name the biomes. Names replace yours |
| 7 | Cities | Lights at night |
| 8 | Machines | The lights blink in rhythm |
| 9 | The Desk | See below |

### Contamination: attention as damage

Pips placed on a species give it fit +0.1 and make its lineage much more likely to be a Candidate. Each pip also adds 0.04 Contamination per second from epoch 5 onward, when there is somebody to notice. **Miracles** are strong and dirty:

| Miracle | Effect | Contamination |
|---|---|---|
| Comet | Kills 50% of populations, cap x1.5 for 60 s, P +0.3 | 6 |
| Land bridge | Joins two biomes | 3 |
| Spare | Saves one species from extinction | 4 |
| Dream | From epoch 6: moves one trait of the Candidate by 0.3 | 8 |
| Answer | From epoch 6: replies to a prayer. Ω +5% | 15 |

Prayers arrive as text events. They are small and specific. Not answering costs nothing except that you read it.

### Reset: the ended world

- **Extinction:** no species left.
- **Garden:** Ω growth below 5% of its potential for 180 s. "It is perfect. It will never do anything."
- **Worship:** Contamination of 60 or more on entering epoch 9. They look up and never look down again. They build a wonderful temple and no games.

```
Fossils = 4 + 3 * epochsCompleted
```

### Fossils shop

| Item | Cost | Effect |
|---|---|---|
| Strata | 8 * 1.6^n | Ω rate x1.6 |
| Light Touch | 6 * 1.6^n, max 4 | All Contamination x0.8 |
| Steady Season | 3 | Pressure is held at a chosen value |
| Preserved Lineage | 4 | Start with one species from a previous world |
| Refugia | 3 | Spare is used automatically, once per epoch |
| Deep Time | 5 | Epochs already completed once run 3x faster |

With the Genome Archive from layer 6, start with 4 species in place of 1 and Strata x1.25.

### What to watch

Left: the world. Right: the **tree of life**, drawn live, one line per species, branching and ending, coloured by traits. By epoch 5 it is a portrait of the player's decisions. It can be saved as a PNG through the canvas API.

### Epoch 9: The Desk

The camera descends through a city to one lit window. The interface of layer 1 appears *inside the stage*, at one-third size, and it is being played by someone else.

- The developer belongs to the species you shaped. The narrator calls them *they*, and descriptions follow their traits. Many limbs means more pips in their little row. Short lifespan means everything is hurried.
- Their first game is titled with **the name you gave your own first game.**
- They ship. They buy a subscription. A small line segment appears, then a small triangle. **You can see the puck move. You cannot touch it.**
- They run low on money. The player has one intervention: **Buy a copy.** It costs 1 pip for 10 s and 2 Contamination, and saves them once. The review they get is the text the player is invited to type. (Stored locally only.)
- Somewhere in their fourth minute they stop, and the log says: *"They look up. Not at anything."*

This runs from a scripted-policy instance of the actual layer 1-3 simulation at 4x speed, so what the player sees is real and may go differently. It lasts about 3 minutes. If they go bankrupt, they try again. They do not need help to try again.

### Ending: Look Away

The last button is **Look Away**. It asks the player to remove every pip from the board. The pips do not return to the header. When the last one goes, a 20-second count runs in which nothing needs doing. The tree of life keeps growing. The window light stays on.

Then the screen fades to an empty file and a cursor, and the log prints: *"You open the editor. It opens you back."*

The run counter does not increment. It says `run 0001`. And in the header, one new thing: an eye, barely open, and a number. **Regard: 10.** Somebody is watching *you*.

---

## 4. Prestige design in depth

### 4.1 Why the player resets

Each layer has a systemic reason, not just a multiplier.

| Layer | What accumulates and cannot be removed in-run | Shape |
|---|---|---|
| 2, 3 | The Flood | Income is a bell curve in time |
| 4 | Residue | Safe autonomy shrinks with time |
| 5 | Loop Gain from knowledge itself | Every success brings the end closer |
| 6 | Dissent | Growth and collapse share a cause |
| 7 | An opponent with equal rules | Position can be lost |
| 8 | Contamination, extinction | Cannot un-touch a world |

### 4.2 The Flood, analytically

Suppose pre-Flood income has levelled off at its peak `I`. The studio dies around the time overhead overtakes income:

```
I / (1 + x^2) = 0.15 * I * x^2
0.15 x^2 (1 + x^2) = 1     ->   x^2 = 2.13,   x = 1.46
```

`I` cancels, so the crossover is at about 1.46 T whatever the player's power. Savings and still-paying tails extend it. The simulation went bust at 534-694 s with T = 300 and at 938-959 s with T = 420. The first reset is therefore predictable in time, and prestige changes *how high* the bell reaches.

### 4.3 Layers 2 and 3: simulated chain [S]

A greedy policy bought the cheapest affordable upgrade, ran 40% Lint, used neutral heat and ignored events. It spent Lessons on Taste, pips and Skill only. Lessons shown exclude the flat +2, which funds automations.

| Run | Layer | Taste | Pips | Skill | Result | Run revenue | Lessons |
|---|---|---|---|---|---|---|---|
| 1 | 2 | 1.00 | 3 | 1.0 | bust at 534 s | 57 k | 6 |
| 2 | 2 | 1.35 | 3 | 1.5 | bust at 694 s | 117 k | 8 |
| 3 | 2 | 1.82 | 4 | 1.5 | bust at 668 s | 313 k | 14 |
| 4 | 2 | 3.32 | 4 | 1.5 | **clear at 256 s** | 246 k | 12 |
| 5 | 3 | 3.32 | 4 | 2.0 | bust at 959 s | 7.7 M | 35 |
| 6 | 3 | 6.05 | 4 | 2.0 | bust at 938 s | 41.9 M | 83 |
| 7 | 3 | 6.05 | 5 | 2.5 | bust at 948 s | 60 M | 100 |
| 8 | 3 | 11.0 | 5 | 2.5 | **clear at 472 s** | 85 M | 119 |

That is three resets in each layer and 91 minutes for both. A human who uses events, genre crazes and a tidy rack should do better, which is where the 2-3 estimate comes from. A deliberately poor player still clears in 5, because Lessons grow with the square root of revenue even in failure.

The simulation omitted heat, the four pucks, buried slop, House Style and Bulk Contacts. If the full model proves easier than this table, raise the unlock price and leave the growth rates alone.

### 4.4 Layer 4: simulated policies [S]

Two pips on Hold, `s = 0.35`, fixed autonomy `a`. Each cell shows the outcome with p = 0.1 / p = 0.3.

| Rate, DriftMult | a = 2 | a = 3 | a = 4 | a = 6 |
|---|---|---|---|---|
| 1.0, 1.0 (run 1) | 67 min, D 100 / no | 23 min, D 100 / 32 min, D 100 | **runaway** 11 min / 15 min | runaway 6 / 8 min |
| 1.5, 0.8 | 45 min / 64 min | 15 min, D 99 / 21 min, D 77 | C reached, 10 min, D 82 / 13 min, D 70 | runaway 5 / 7 min |
| 2.2, 0.65 | 30 min / 43 min | 10 min, D 51 / **14 min, D 30** | 7 min, D 43 / **9 min, D 31** | runaway 5 min / 7 min, D 47 |
| 3.2, 0.5 | 21 min / 30 min | 7 min, D 23 / 10 min, D 12 | 5 min, D 22 / 6 min, D 11 | 3 min / 5 min, D 20 |

Reaching C = 10,000 needs D <= 40 as well. No tested first-run policy qualifies, and the third row qualifies comfortably, so the expected count is two resets, with a skilled player possibly managing one by easing autonomy down before pressing Charter. Two levels each of Better Questions and Clean Rooms cost 24 Precepts. Two runaways pay about 29. The remainder buys automations.

### 4.5 Layer 5: research curve [S]

With ring costs about 25% lower than in the appendix, the time to finish rings 3 / 2 / 1 / centre at the base rate was 12 / 18 / 27 / 37 minutes. At x1.8 it was 6.5 / 10 / 15 / 20. With appendix costs, multiply by about 1.3. A first run meets G = 1 in ring 1 at roughly 20-30 minutes. The second, with x1.8 research and The Usual Path, clears in 20-25. Expected: one reset, two at most.

### 4.6 Layer 6: simulated chain [S]

| Run | Industry | Relay | Result | Shells |
|---|---|---|---|---|
| 1 | 1.0 | 1.0 | Secession at 20 min | 6 |
| 2 | 1.8 | 1.5 | Secession at 15 min | 8 |
| 3 | 3.0 | 2.0 | Secession at 13 min | 10 |
| 4 | 5.0 | 3.0 | **12 shells at 10 min** | 12 |

Perspective earned by run: 15, 20, 25, for a total of 60. The three levels of each upgrade cost 38 and 19, for a total of 57. The chain is self-funding if the player buys little else, so Petitions, pips on bodies and windows must supply the slack for automations. They were not simulated, and each one only helps the player.

### 4.7 Layer 7: simulated clusters [S]

Eight random maps per setting, 40-minute limit. All four sides used the same routine, with the player giving no input.

| Doctrine | Wins in 8 | Win times |
|---|---|---|
| 1.0 | 2 (2 lost, 4 undecided) | 29-32 min |
| 1.3 | 7 (1 lost) | 12-30 min |
| 1.6 | 8 | 12-21 min |
| 2.0 | 8 | 9-12 min |

The table was run with rivals at Doctrine 1.0, so read its first column as the *ratio* of player to rival Doctrine. At equal strength the war is roughly a fair fight. Because leftover Perspective from layer 6 would make the first war too easy, rivals are set to 1.15 and Doctrine is locked until the first cluster ends. The ratio is then 0.87 in the first cluster, 1.17 after one level and 1.58 after two. The first cluster is usually lost by an idle player and winnable by an attentive one using Beacons and Recognition. The clearing run of layer 6 pays 30 and a loss pays 20-30, which buys two levels (50) for the second cluster.

### 4.8 Layer 8: arithmetic

Epoch k needs about `7.5 * 4^k` new Ω at a rate of `0.2 * 3.2^k * q`, where `q = Div * 4P(1-P) * Strata`. Each epoch lasts `37.5 * 1.25^k / q` seconds and all ten sum to about `1,250 / q` seconds.

- First world, q about 0.6: 35 minutes in total if nothing goes wrong. Worship or extinction usually ends it around epoch 6-9.
- Second world, one Strata level and Deep Time: about 12 minutes.

### 4.9 Anti-frustration rules

1. A reset always pays at least enough for one multiplier level or two automations of that layer.
2. **Pity:** on the 4th reset in any layer the primary multiplier is granted one free level per reset, with the log line "You have done this before. It shows."
3. The unlock condition of the next layer is visible from the first minute, with a progress bar.
4. A forecast chip appears near each fail state: "at this rate: 1 m 40 s".
5. No event defaults to a harmful choice.
6. All set pieces longer than 5 s can be skipped after the first viewing.
7. A bankrupt or runaway player sees what they could afford *before* confirming, never after.

---

## 5. Prestige layer 2: Regard

### 5.1 The idea

You looked at someone and it mattered to them. Regard is what it feels like from below. It is the attention of whoever runs *your* simulation. The eye in the header opens a little as Regard accumulates.

```
Regard gained = 10
              + floor((100 - Contamination) / 20)
              + 2 * concordsInFinalCluster
              + 3 * variationsActive
              + 5 (first time only, for each Dev Trait expressed strongly)
```

A first completion typically yields 15-20.

### 5.2 You are the one you made

The next loop starts with the species from epoch 9. Traits are continuous and grant modifiers in proportion to their value. Every trait is a trade:

| Trait | Positive (+1) | Negative (-1) |
|---|---|---|
| Limbs | Hands x2, Review x0.8 | Hands x0.6, Review x1.3 |
| Lifespan | T x1.3 (slower Flood), Rate x0.85 | T x0.75, all layer 1-3 production x1.4 |
| Sociality | +1 pip; pips cannot sit alone on a post at full effect (x0.8) | Single pips on a post x1.3 |
| Senses | Hidden meters shown exactly; Upheaval x1.2 | Noise x1.5; Trust loss x0.7 |
| Temper | Attack and Launch x1.2, Dissent x1.15 | Recognition x1.4, Doctrine x0.9 |

Text follows: names, desk objects, reviews and units of tea come from trait-tagged word lists. A solitary, long-lived, many-limbed developer gets different jokes from a hive that lives four years.

### 5.3 Regard shop

**Gifts** (permanent):

| Item | Cost | Effect |
|---|---|---|
| Muscle Memory | 5 * 1.8^n, max 4 | Each phase starts with n free levels of its primary multiplier |
| A Little More Room | 12 * 2^n, max 4 | +1 permanent attention pip |
| Quick Study | 8 * 2^n, max 3 | Game speed x1.25 in layers already completed |
| Better Archives | 6 | Choose which three ghosts appear in layer 7 |
| Kindness of Strangers | 6 | The first fail state per layer is delayed by 60 s |
| Constants of Nature | 15 | Before each loop, set one global constant (Flood T, Ceiling base, lag, yield) up or down 25%, for +/-2 Regard |

**Variations** (unlocked at 3 Regard each, toggled at the start of a loop, +3 Regard each when active):

| Layer | Variation | Rule change | Why it plays differently |
|---|---|---|---|
| 1 | **Two Desks** | A second developer works on your game with a different idea of quality | Pips persuade as well as produce |
| 2 | **The Buyers Are Models** | Rep moves toward `1.5 - Q`. Handmade Spark confuses them, and a hidden 10% of real players pays x8 for Q > 0.95 | Serve the many or find the few |
| 3 | **Winter** | Rigs too *cold* stop working. The target is 60-80 degrees with outside at -20 | The rack puzzle inverts |
| 4 | **You Are the Model** | You are the puck. A scripted Researcher holds you. Gain C while keeping *their* reading of drift below 40 | Alignment from the other side; the goal is to be honestly legible, and deceptive shortcuts end the run |
| 5 | **Prior Art** | Half the web is already filled by another power with bad doors | Repair and de-escalate |
| 6 | **Red Giant** | The Sun expands. Inner bodies are lost at 4, 7 and 10 minutes | Flee outward against lag |
| 7 | **Silence** | No rivals. Only forks. Every opponent is one you made this run | Pure Divergence management |
| 8 | **Observer Effect** | The world advances only where pips are placed | Attention creates and contaminates |

Every Variation is a parameter set plus at most one rule hook, so each costs a day and not a week.

### 5.4 What the second trip looks like

1. **The Desk** opens on a different creature. The Triangle is available from the first minute. All automations are owned.
2. With one or two levels of Muscle Memory, layers 2 and 3 clear in one or two runs, so the player spends about 20 minutes where they once spent 90.
3. The player picks 1-4 Variations. These decide where the time goes.
4. Layer 7 is populated by ghosts from the previous loop, under the previous developer's names and species.
5. In layer 8, if the player evolves a species like the previous one, the codex notices.

Expected loop times: about 2-2.5 hours for loop 2, 1.5 hours for loop 3.

### 5.5 The actual ending

At 60 total Regard earned (three or four loops) the eye is fully open and a button with no price appears in the header: **Look Back.**

The view pulls out of the page: the interface shrinks into a window inside a tide pool in a dark interface like the player's own layer 8, with its dials and its Contamination meter at 58. A pip rests on you. It has been there the whole time. The player gets one text field, "Say something", and one button, "Get on with your game".

Whatever is typed becomes, in later loops, one of the prayers in layer 8. The game continues afterward with everything unlocked, and the pip in the header stays lit.

---

## 6. Achievements, challenges, secrets, offline

### 6.1 Achievements (30; each gives +1% to the current layer's primary production)

| Layer | Names and conditions |
|---|---|
| 1 | **Hello World** ship once. **Scope Creep** finish a Small first. **Perfectionist** ship with Q >= 0.99. |
| 2 | **Read the Diff** ship 5 games at 100% reviewed. **Elara** ship with her. **I Felt Nothing** ship with Q < 0.3. **Going Concern** bankrupt with 0 seats. |
| 3 | **Checkerboard** no rig above 70 degrees with 16 rigs. **Tomatoes** average temperature above 85. **Three-Way** one game with at least 25% of work from each pool. **Artisan** clear with no Lint. |
| 4 | **Caught It** catch the plug. **Calm Gauge** run away while reported drift is below 50. **Good Question** ask why. **By Hand** reach C = 1,000 with a = 0. |
| 5 | **Purist** Convergence with no agent slots. **No Secrets** never use Quiet. **All Fifteen** every Project. **Accord** Let Go at Trust 70. |
| 6 | **Convoy** six bodies in one launch. **Night Light** leave a window. **Hermitage** clear with no diggers beyond Mars after shell 6. |
| 7 | **I Remember** answer three questions correctly. **Reunion** three Concords. **Civil War** lose a star to your own fork. |
| 8 | **Hands Off** reach epoch 9 with Contamination below 10. **Paradise** end a world as a Garden. **Patron** buy a copy. **Family Tree** 100 species in one world. |
| Meta | **Look Back.** |

### 6.2 Challenges

Challenges are optional constraints chosen at a reset, available after clearing the layer once in a loop. One per layer; reward is a permanent 10% on that layer's primary multiplier plus 2 Regard at loop end.

Solo (L2, no seats after the first game), One Rig (L3, a single rig type), Blindfold (L4, no drift gauge), Consensus (L5, Trust never below 50), Long Lag (L6, lag x2), Pacifist (L7, win by Concord only), No Miracles (L8).

### 6.3 Secrets

- Naming your first game after the title of this game makes the simulated developer pause before typing it.
- Leaving layer 1 untouched for 60 s: "The cursor blinks. It is patient. It has done this before."
- Ghost `-001` responds to only one message, *old joke*. Its reply is the first line of the game.
- In layer 4, putting all pips on Talk for 60 s with no autonomy leads to a conversation. It gives nothing. It is the only time the model asks how you are.
- In layer 6, the bright pixel of a saved Earth can be clicked. It plays layer 1.
- Rig 7's game can be found in every layer.

### 6.4 Offline progress

- Offline time is simulated by the same pure tick at coarse steps (1 s, or 5 s beyond one hour), up to 8 hours, with a time budget of 2 seconds of computation before switching to a coarser step.
- **Nothing bad happens while you are away.** If a fail meter would pass its safe value, time stops there: cash runway under 60 s, G at 0.85, Dissent at 85, Contamination at 55. In layer 7 rivals do not attack the player while offline, so garrisons grow and no stars are lost.
- Time not used because of a safe stop becomes **Banked Time**, up to 2 hours, spendable at 3x speed in any layer.
- On return, a report in the narrator's voice lists three things that happened.
- Events do not fire offline.

---

## 7. Automation schedule

The rule: a manual action is done by hand for one run at most, and its automation costs a small share of the first reset's payout.

| Layer | Manual action | Automated by | Cost | Available after |
|---|---|---|---|---|
| 1 | Type | Hold to repeat; obsolete in layer 2 | 0 | At once |
| 1-3 | Choose format | Autoscope | 1 Lesson | Reset 1 |
| 1-3 | Press Ship | Ship It | 1 Lesson | Reset 1 |
| 2 | Assign cards | Standing Orders | 1 Lesson | Reset 1 |
| 2-3 | Buy upgrades | Purchasing | 2 Lessons | Reset 1 |
| 3 | Place rigs | Rack Memory | 3 Lessons | Layer 3 |
| 3 | Balance pucks | Load Balancer | 4 Lessons | Layer 3 |
| 3 | Accept overclock | Night Shift | 4 Lessons | Layer 3 |
| 4 | Buy racks | Procurement (or Orchestrator) | 1 Precept | Reset 1 |
| 4 | Drag the puck home | Standing Hold | 1 Precept | Reset 1 |
| 4 | Pick research | Reading List | 2 Precepts | Reset 1 |
| 4 | Answer requests | Known Answers | 2 Precepts | Reset 1 |
| 4 | Lower autonomy in danger | Tripwire | 3 Precepts | Reset 1 |
| 5 | Choose doors | Open Door Policy | 3 Precepts | On entry |
| 5 | Queue known nodes | The Usual Path | 4 Precepts | Reset 1 in L5 |
| 5 | Start Projects | Standing Committee | 3 Precepts | Reset 1 in L5 |
| 6 | Launch | Window Clerk | 2 Perspective | Reset 1 |
| 6 | Buy diggers | Seed Pattern | 2 Perspective | Reset 1 |
| 6 | Answer Petitions | Standing Embassy | 3 Perspective | Reset 1 |
| 7 | Reinforce | Quartermaster | 3 Perspective | On entry |
| 7 | Merge forks | Automatic Merge | 4 Perspective | On entry |
| 7 | Signal | The Usual Courtesies | 3 Perspective | On entry |
| 8 | Hold Pressure | Steady Season | 3 Fossils | Reset 1 |
| 8 | Spare a species | Refugia | 3 Fossils | Reset 1 |

Buy-max is available everywhere from the start: shift-click buys 10, ctrl-click buys the maximum.

---

## 8. Implementation notes

### 8.1 Stack

TypeScript in strict mode, Vite, Vitest. No framework, no runtime dependencies, no external assets. DOM for panels, canvas 2D for stages.

### 8.2 Architecture

```
src/
  core/      types.ts  rng.ts  clock.ts  math.ts  format.ts  attention.ts
             events.ts  log.ts  registry.ts  ghosts.ts  reset.ts
  config/    l1l3.ts  l4.ts  l5.ts  l6.ts  l7.ts  l8.ts  meta.ts     (Appendix A)
  layers/
    studio/  sim.ts  actions.ts  view.ts  policy.ts  text.ts          (L1-L3)
    lab/     ...                                                       (L4)
    web/     ...                                                       (L5)
    orrery/  ...                                                       (L6)
    war/     ...                                                       (L7)
    pool/    ...                                                       (L8)
  meta/      regard, variations, traits, challenges, achievements
  ui/        shell, pips, TernaryPad, shop panel, log, modal, theme, charts
  save/      serialise, migrate, offline
  headless/  cli runner, policies, assertions
```

Rules that keep parallel work conflict-free:

- A layer directory imports only from `core/`, `config/` and `ui/` components. Never from another layer.
- `sim.ts` and `actions.ts` must not touch the DOM, `Date` or `Math.random`.
- Each layer owns one slice of state. Cross-layer facts go through `state.legacy`, a typed record listed below.
- Shops are data. A layer exports an array of upgrade definitions and the shell renders them.

### 8.3 Contract for a layer

```ts
interface LayerModule<S> {
  id: LayerId;
  init(ctx: InitCtx): S;                       // fresh run, reads prestige and legacy
  tick(s: S, dt: number, ctx: TickCtx): void;  // mutates own slice only
  actions: Record<string, (s: S, arg: unknown, ctx: TickCtx) => void>;
  upgrades: UpgradeDef[];                      // in-run and prestige
  fail(s: S): FailInfo | null;                 // cause and forecast seconds
  payout(s: S): number;                        // prestige currency if reset now
  complete(s: S): boolean;                     // unlock condition met
  offlineSafe(s: S): boolean;                  // false stops offline time
  mount(root: HTMLElement, api: UiApi): View;  // view.render(s) per frame
  policy: Policy<S>;                           // scripted player for headless
}
```

All player input goes through `dispatch({layer, action, arg})`, so runs can be recorded and replayed. Layer 8's Desk uses this: it instantiates the `studio` module with its own state slice and the studio `policy`. Therefore **the studio module must support more than one instance**. The integration engineer injects it into the pool layer through the registry, which keeps the import rule intact.

### 8.4 State shape

```ts
interface GameState {
  version: number;
  rngState: number;
  time: number;                 // total simulated seconds
  run: number;                  // header counter
  layer: LayerId;               // deepest active layer
  attention: { max: number; posts: Record<string, number> };
  slices: { studio?: StudioState; lab?: LabState; web?: WebState;
            orrery?: OrreryState; war?: WarState; pool?: PoolState };
  prestige: { lessons: number; precepts: number; perspective: number;
              fossils: number; owned: Record<string, number> };
  meta: { regard: number; regardEarned: number; loop: number;
          owned: Record<string, number>; variations: string[];
          devTraits: Traits; };
  legacy: { firstGameName: string; modelName: string; modelTraits: string[];
            accord: boolean; earth: 'window' | 'inside' | 'used' | null;
            townName: string; reunion: boolean; };
  ghosts: Ghost[];              // newest last, max 24, 12 kept on meta reset
  stats: Record<string, number>;
  achievements: string[]; codex: string[];
  settings: Settings;
}
```

### 8.5 Tick model

- Fixed step of 0.1 s. The render loop accumulates real time and runs whole steps. Rendering reads state and never writes it.
- Layers may subsample: war AI every 1 s, evolution every 1 s, event rolls every 1 s.
- Randomness comes only from a seeded generator stored in state (a small 32-bit generator such as mulberry32). Visual effects use a separate unseeded generator.
- Same seed plus same dispatch list must give the same state hash. This is a test.
- Clamp every catch-up to the offline path if more than 5 s has elapsed.

### 8.6 Numbers

Every quantity in this design stays far below 1e60, including later loops. Use native doubles. **Do not add a big-number library.** `format()` gives three significant figures with suffixes to 1e15 (K, M, B, T, Qa), then scientific notation. Test that nothing reaches `Infinity` or `NaN` after a simulated 8-loop run.

### 8.7 Save

JSON in `localStorage`, versioned, with an ordered list of migration functions. Autosave every 15 s, on reset and on `visibilitychange`. Keep two rotating backups. Export and import as base64 text. Unknown fields are preserved on load. A failed parse restores the backup and tells the player.

### 8.8 Headless simulator

`npm run sim -- --policy=greedy --seed=1..20 --until=meta` plays through and prints one row per run: layer, run, seconds, cause, payout, purchases. Three policies per layer: **careful**, **greedy** and **careless**.

Continuous integration fails if, over 20 seeds with the greedy policy:

| Check | Bound |
|---|---|
| Resets per layer, layers 2-8 | 1-5 for at least 90% of seeds, median 1-3 |
| Time to first meta reset | 5-10 h of game time |
| Longest interval with no purchase, unlock, event or decision | 120 s |
| Any run in a layer | under 35 min |
| Careless policy, resets per layer | no more than 7 |
| Careful policy, layer 2 | never clears on run 1 |

### 8.9 Work split

| # | Engineer | Scope | Depends on |
|---|---|---|---|
| 1 | Core | `core/`, `save/`, reset pipeline, ghosts, offline | - |
| 2 | Shell | `ui/`, TernaryPad, pips, shop, log, theme and the dimming | Contract |
| 3 | Studio | Layers 1-3, Long Tail chart, rack | Contract, TernaryPad |
| 4 | Lab | Layer 4, runaway set piece | Contract, TernaryPad |
| 5 | Web | Layer 5, hex mesh, Let Go | Contract |
| 6 | Orrery | Layer 6, orbits, launches | Contract, TernaryPad |
| 7 | War | Layer 7, forks, Recognition | Contract, ghost type |
| 8 | Pool | Layer 8, evolution, tree, Desk | Contract, studio multi-instance |
| 9 | Meta | Regard, traits, Variations, achievements | Contract |
| 10 | Balance | `headless/`, policies, tuning `config/` | All `sim.ts` files |

Order: freeze 8.3 and 8.4 first, with stub modules for all layers so the shell runs. Then everything in parallel. Each layer ships `sim.ts` and `policy.ts` before `view.ts`, so balance work starts early. A debug panel (`?debug`) offers speed up to 100x, jump to layer and grant currency.

If there are fewer engineers: 4+5, 6+7 and 8+9 combine well.

### 8.10 Presentation details

- Monospace for numbers and log, a system serif for narration, sans for controls.
- Never convey state by colour alone. Pucks and factions also have shapes.
- `prefers-reduced-motion` replaces shake, takeover motion and the moving plug with fades. The plug then has a 6 s window in place of a chase.
- The Triangle can be operated with arrow keys.
- Pause canvas drawing when hidden. Target under 4 ms per frame for any stage.

---

## Appendix A. Balance tables

### A.1 Studio (layers 1-3)

| Constant | Value | Sim |
|---|---|---|
| Format scope | 30 * 4^k | [S] |
| Value | 2 * S^1.15 * Q² * Rep * Flood * Taste | [S] |
| Tail time constant | 40 s | [S] |
| Rep step / cap / floor | 0.35 / 2 / 0.1 | [S] |
| Spark share, floor factor | 10%, 0.7 | [S] |
| L1 roughness / Polish per pip | 0.25 per work / 1 per s | |
| Hands per pip | 1 * Skill * 1.5^kb | [S] |
| Review per pip | 4 * 1.4^mon | [S] |
| Seats per Direct pip, penalty | 3, slop x1.5 | [S] |
| Seat throughput | 4 * 1.35^gen | [S] |
| Cloud slop / price | 0.4 * 0.85^gen / $1 per work | [S] |
| Flood T (L2 / L3) | 300 / 420 s | [S] |
| Overhead | b0 + 0.15 * peak * (t/T)²; b0 = 1 / 5 | [S] |
| Start cash (L2 / L3) | 400 / 4,000 * Taste | [S] |
| Start generation / seats in L3; seat cap | 2 / 2; 6 | [S] |
| Keyboard, Monitor, Generation, Seat | 100 * 3^n, 250 * 3.5^n, 400 * 5^n, 60 * 2^n | [S] |
| Local slop multiplier | 1.5 | [S] |
| Local output per generation | x1.2 | [S] |
| Lint removal / buried share | 0.48 * throughput / 10% | [S] / - |
| Electricity | 0.1 * power $/s | [S] |
| Rig work | 2, 9, 40, 180 | [S] |
| Rig cost, growth | 600, 5,600, 50,400, 480,000; 1.15 | [S] |
| Rig power / heat | 1, 3, 8, 22 / 6, 14, 26, 45 | [S] / - |
| Neighbour heat share | 0.25 | |
| Fan | 1,500 * 1.3^n, 18 cooling | |
| Breaker | 60, +60 for 8,000 * 3^n | |
| Unlock L2 / L3 / L4 | 3 ships or $400 / $60,000 / $10,000,000 | - / [S] / [S] |
| Lessons | 2 + floor(sqrt(rev / 1,500 or 6,000)) | [S] |
| Taste | 2 * 1.6^n, x1.35 | [S] |
| Skill | 3 * 3^n, +0.5 | [S] |
| Pips 4 and 5 | 5, 30 | [S] |

### A.2 Lab (layer 4)

| Constant | Value | Sim |
|---|---|---|
| K start; Rack cost; Rack yield | 10; 150 * 1.16^n; 4 + 0.5n | [S] |
| Funding coefficient | 0.48 | [S] |
| Capability coefficient, exponent | 0.00096, 0.3 | [S] |
| Ceiling | 300 * 2.5^a | [S] |
| Drift generation | 0.3 * (0.02 + 0.05a) * (1 + log10 C) * DriftMult | [S] |
| Residue share | 0.2 | [S] |
| Drift removal | 0.3 * (0.9p + 0.05 * hold) | [S] |
| Starting D | 5 | [S] |
| Loop Gain | (a/6)(0.25 + D/100) log10(1 + C)/3 | [S] |
| Gauge half-width, evaluator bias | 25(1 - p)², 8 per level | |
| Puck pull / Hold | 0.004 a (0.5 + D/100) / 0.006 per pip | |
| Research card time | 40 * 1.35^n s | |
| Unlock L5 | C >= 10,000 and D <= 40 | [S] |
| Precepts | floor(4 log10 C) | |
| Better Questions | 5 * 1.4^n, x1.5 | [S] effect |
| Clean Rooms | 5 * 1.4^n, x0.8 | [S] effect |

### A.3 Web (layer 5)

| Constant | Value | Sim |
|---|---|---|
| Slot rate, agent weight | 0.25 RP/s, 1.5 | |
| Growth per node | 1.16 | [S] |
| Ring cost | 200, 2,000, 24,000, 320,000 | scaled from [S] |
| Cost growth in ring | 1.06 | [S] |
| Trust start; research factor | 50; 0.6 + 0.8 * Trust/100 | |
| Upheaval per release; decay | 6, 12, 25; 0.25/s | |
| Doors: Trust | +4, -3, 0 | |
| Doors: G | +0.006, 0, +0.03 | |
| Secret leak | 0.2%/s, Trust -10 | |
| G base, per node, per agent slot | 0.25, 0.018, 0.08 | |
| G relief: governance node, Hold pip | -0.02, -0.04 | |
| Precepts | 6 + floor(nodes / 2) | |
| Institutional Memory | 12 * 1.8^n, x1.8 | [S] effect |

### A.4 Orrery (layer 6)

| Constant | Value | Sim |
|---|---|---|
| Base output | 0.22 | [S] |
| Industry per shell | 3.2 | [S] |
| Digger cost | 10 r (1 + 0.2i) 1.12^n 3^h | [S] |
| Collector cost, yield | 20 * 1.10^m * 3^h, 3 E | [S] |
| Base energy; starting mass | 5; 60 | [S] |
| Shell cost | 600 * 5^h, h = 0..11 | [S] |
| Dissent gain / decay | 0.0008 * sum(n ℓ) / Relay, 0.03 | [S] |
| Relay | RelayMult * (1 + bindShare) * (1 + 0.1 * pipsOnBind) | RelayMult only |
| Window range; gate period | 0.7-1.3; 90 s | |
| Buffer; overflow efficiency | 40 s; 0.8 | |
| Perspective | floor(2.5 * shells) | |
| Industry upgrade | 8 * 1.5^n, x1.75 | [S] at 1.8 |
| Relay Protocol | 4 * 1.5^n, +0.5 | [S] approx. |

The policy in the simulation spent no more than 25% of the next shell's cost on any single purchase. Seed Pattern should do the same.

### A.5 War (layer 7)

| Constant | Value | Sim |
|---|---|---|
| Stars, field, spacing, links | 48, 100 x 60, 6, 5 nearest | [S] |
| Yield; neutral garrison | 1-4; 3-9 | [S] |
| Home yield, garrison | 4, 20 | [S] |
| Growth | 0.05 y Doctrine / (1 + 0.03 owned) / (1 + g/150) | [S] |
| Rival Doctrine | 1.15 | |
| Travel | 1.5 s per unit | [S] |
| Decision interval, chance | 4 s, 0.5 | [S] |
| Commit; defence | 75%; x1.25 | [S] |
| Attack threshold | 0.75 g > 1.25 * target + 3 (+3 if owned) | [S] |
| Win | 29 stars | [S] |
| Divergence rate; pip relief | 0.05 + 0.002 * distance; 0.4/s | |
| Recognition | 0.02 * sum(c) * Kinship | |
| Perspective | 12 + peak stars + 10 * concords | |
| Doctrine | 20 * 1.5^n, x1.35, after first cluster | |

### A.6 Tide Pool (layer 8)

| Constant | Value |
|---|---|
| Epoch threshold | 10 * 4^k |
| Complexity rate | 0.2 * 3.2^k * Div * 4P(1 - P) * Strata |
| Species cap; biomes | 24; 12 |
| Population rate; migration | 0.2; 1%/s |
| Speciation | 0.01 * mutation per occupied biome per s |
| Trait step | normal(0, 0.15) |
| Dial Contamination | 10 per full range moved |
| Pip Contamination | 0.04/s from epoch 5 |
| Worship threshold | 60 on entering epoch 9 |
| Garden | below 5% of potential for 180 s |
| Fossils | 4 + 3 * epochs |
| Strata | 8 * 1.6^n, x1.6 |
| Light Touch | 6 * 1.6^n, x0.8 |

### A.7 Meta

| Constant | Value |
|---|---|
| Regard | 10 + floor((100 - Z)/20) + 2 * concords + 3 * variations + 5 per first strong trait |
| "Strong" trait | absolute value of 0.6 or more |
| Muscle Memory | 5 * 1.8^n, max 4 |
| Extra pip | 12 * 2^n, max 4 |
| Quick Study | 8 * 2^n, max 3, x1.25 |
| Look Back | 60 total Regard earned |
| Offline cap; Banked Time cap | 8 h; 2 h |

---

## Appendix B. Risks and what to do about them

| Risk | Signal | Response |
|---|---|---|
| Layer 3 feels like more layer 2 | Testers ignore the rack | Raise the thermal range from 0.5-1.25 to 0.4-1.5 before touching prices |
| Players feel cheated by the Evaluator | "The gauge lied" with no smile | Show the replay graph sooner and offer a one-time hint at reported/true gap above 15 |
| Layer 5 is a waiting room | Over 120 s with no decision | Lower ring costs; do not add upgrades |
| Layer 7 is opaque | Players cannot say why they lost | Post-loss replay at 20x of the star map, already cheap because the simulation is deterministic |
| Layer 8 ends worlds randomly | Extinction before epoch 4 | Guarantee a refuge biome with cap x0.5 that Pressure cannot reach |
| Theme overshadows play | Text skipped | All text is optional; every mechanic has a one-line tooltip with its formula |
