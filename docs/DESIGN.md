# ATTENTION IS ALL YOU HAVE

*An incremental game in eight layers about delegation, and about who is watching.*

---

## 0. How to read this document

- Formulas are normative. `x` is a state variable, `cost(n) = base * growth^n` where `n` is the number already owned.
- All rates are per second of game time. Game time equals real time unless a speed modifier says otherwise.
- `config/` in formulas and tables means `src/config/`. Constants are defined there; Appendix A lists them by the same names. Change the config, the prose and the appendix together.
- Simulated results in sections 2.7 and 4 come from the headless simulator (section 8.8), which plays the real layer code with scripted policies. Each table names its policy and seeds.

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
| run 0007  title  [pips ●●●○○]  forecast  key resource | Menu |
+----------------+-----------------------------+---------------+
| LEGACY STRIP   | GOAL (unlock progress)      | THE TRIANGLE  |
| one line per   |-----------------------------| (instrument)  |
| finished layer |                             |---------------|
|                |      STAGE                  | layer panels  |
|                |      layer specific         |---------------|
|                |-----------------------------| shop          |
|                | POSTS (where pips go)       | voluntary end |
+----------------+-----------------------------+---------------+
| LOG (newest first, three visible)   | DECISIONS (if any open) |
+--------------------------------------------------------------+
```

- **Legacy strip.** When a layer is completed it collapses into a single line with a tiny live glyph: the studio becomes `▂▃▅ studio: Gravel Simulator and 13 others, still selling`, the lab becomes a slowly turning triangle. Finished layers need no further input, ever.
- **Attention pips.** Filled pips are free, hollow ones are posted. Click a post to add a pip, right-click or long-press to remove one. Keyboard: number keys select a post, `+`/`-` move pips. A post can have a limit and a travel delay.
- **Shop.** Four tabs: *Now* (in-run), *Lasting* (prestige multipliers), *Automate*, *Regard*. A layer's items are sold only while that layer is active. Pips and Regard gifts are sold in every layer in which their currency is on show.
- **Decisions** are cards beside the log with a countdown. The option taken on timeout has a dashed border. At most 4 are open at once.
- **Set pieces.** While one runs, the shop and the voluntary reset are locked and the forecast is hidden.
- **Menu.** Settings, achievements, codex and the list of past runs.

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

The seventh pip must be bought before the eighth is offered. Events can take a pip away for some seconds and return it to its post, or lend one.

Moving a pip is instant in layers 1-5. In layer 6 a pip sent to a body is delayed by light-lag, in layer 7 a pip sent to a fork is delayed by its distance from home, and in layer 8 placing one changes the thing it is placed on.

Pips stay on their posts through a reset in layers 4 and 6, in layers 2 and 3 only with Standing Orders, and in layer 7 only on the first fork. In layers 5 and 8 the board is new, and they return to the header.

### 2.3 The Triangle, layer by layer

| Layer | Form | Corners | New property |
|---|---|---|---|
| 1 | A dot | You | It is only you |
| 2 | A segment | You - Cloud | A choice exists |
| 3 | A triangle with four pucks | You - Cloud - Local | Several choices at once |
| 4 | One heavy puck | Serve - Train - Probe | It moves by itself |
| 5 | A mesh of 54 triangles | Three technologies | You close them |
| 6 | One puck and its shadow | Dig - Gather - Bind | It obeys you late |
| 7 | Up to six pucks | Expand - Fortify - Commune | Copies of you hold them |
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
| Phase prestige currency and multipliers | Kept | Kept | Lost |
| Automations | Kept | Kept | **Kept forever** |
| Attention pips | Kept | Kept | Back to 3, plus Regard pips and the sociality pip |
| Ghosts | One added, newest 24 kept | - | Newest 12 kept |
| Free primary levels from Pity (4.9) | Kept | Kept | Lost |
| Achievements, codex, statistics, settings, preferences, Banked Time | Kept | Kept | Kept |
| Completed challenges, cleared layers | Kept | Kept | Kept |
| Regard, gifts and unlocked Variations | Kept | Kept | Kept |
| Run counter | +1 | - | Back to 1 |

**The checkpoint rule.** A reset never returns the player to an earlier layer. It returns to the *start of the current layer*. The one narrative exception: the first bankruptcy in layer 2 plays layer 1 as a five-second montage of log lines and drops the player at the start of layer 2. It plays in the first loop only.

A completed layer also pays its prestige currency, by the same formula as a reset. Layer 1 and the final clear of layer 8 pay nothing.

### 2.7 Duration

Game time and resets per layer as played by the simulator's **greedy** policy, seeds 1-20. Resets are minimum / median / maximum; times are medians and include every run of the layer. Layer 1 is part of the total. The policies do not stop to read, so a person takes longer.

| Layer | Loop 1 resets | Loop 1 time | Loop 2 resets | Loop 2 time |
|---|---|---|---|---|
| 1 | 0 | 1 min 6 s | 0 | - |
| 2 | 2 / 3 / 3 | 30 min 5 s | 0 / 1 / 1 | 13 min 43 s |
| 3 | 2 / 3 / 3 | 46 min 48 s | 0 / 1 / 2 | 20 min 26 s |
| 4 | 2 / 2 / 3 | 23 min 44 s | 0 / 1 / 1 | 10 min 53 s |
| 5 | 1 / 2 / 2 | 32 min 54 s | 1 / 2 / 2 | 11 min 53 s |
| 6 | 2 / 2 / 3 | 39 min 33 s | 0 / 1 / 1 | 14 min 4 s |
| 7 | 0 / 1 / 2 | 29 min 49 s | 0 / 0 / 0 | 11 min 18 s |
| 8 | 1 / 1 / 1 | 35 min 40 s | 1 / 1 / 1 | 18 min 10 s |
| **Total** | | **3 h 56 min** (3 h 32 min to 4 h 10 min) | | **1 h 41 min** |

Loop 2 is played with no Variations, after spending the Regard of loop 1 on gifts.

---

## 3. The layers

## LAYER 1: THE DESK

**Verb: make.** Length: about a minute if played flat out, 3-4 minutes with reading. No fail state.

### Core loop

You have 3 attention pips and one game in development. Pips go on two posts:

- **Build:** each pip does 1 work/s. Building leaves rough edges: 0.25 per unit of work.
- **Polish:** each pip removes 1 rough edge/s. Never needed in full, always tempting.

There is one button, **Type**, worth +1 work, limited to 5 per second. It is useful for the first minute and pointless by the fourth, which is the first delegation lesson. Holding the button auto-repeats at 5/s, so nobody has to click quickly.

When progress reaches the scope `S`, **Ship** lights up. The player may keep polishing before pressing it.

### Formats

`S(k) = 30 * 4^k`: Jam (30), Small (120), Mid (480), Big (1,920), Epic (7,680), Saga (30,720), Franchise and so on. Layer 1 offers Jam and Small only. The first game starts as a Jam. While it is unfinished the player may turn it into a Small and keep the work done.

### Shipping

```
f       = roughness_or_slop / S, clamped to 0..0.95
spark   = 0.7 + 0.3 * min(1, handmade_spark / (0.1 * S))     (always 1 in layer 1)
Q       = (1 - f) * spark
V       = 2 * S^1.15 * Q^2 * Rep * Flood * Taste * bonus
Rep     += 0.35 * (min(2, (Q/0.75)^2) - Rep)
```

`bonus` is the achievement and challenge multiplier (6.1, 6.2). Rep is clamped to 0.1..2 and starts at 0.5 in layer 1, and at 1 in layers 2 and 3.

`V` is not paid at once. It joins the **Long Tail**: each game pays `remaining / 40` per second, an exponential decay with a 40 s time constant. Reputation enters multiplicatively, so in steady state income scales close to `Q^4`. This is why slop is ruinous even though each unit of it is cheap.

### Sequence

1. After the first ship the player names the game (random suggestion supplied), and then the developer. **The game's name is saved permanently.** It matters hours later.
2. After the second ship, rent is $1/s. In layer 1 cash cannot fall below 0.
3. After the fifth ship, or at $400 with at least one ship, an advert appears: "Ship faster. First month free." Clicking it unlocks layer 2. From loop 2 on, one ship is enough. Any cash below $400 is topped up to $400 ("your mother's other account").

Games go on selling when the studio moves on: everything still owed follows the player into layer 2, and half of it into layer 3. One pip starts on Hands and one on Review.

### On screen

The Long Tail is a stacked area chart drawn on canvas. Each shipped game is a coloured layer rising sharply and thinning away. Reviews drift upward out of it as small text. This chart persists through layer 3 and becomes a mountain range. In layers 1 and 2 the developer is drawn at a desk that collects objects as games ship; layer 2 keeps the first six. A later loop's developer is drawn from their traits, with a chip for each trait of 0.05 or more either way that explains its effect.

### Events

Two, both scripted. After the second ship a streamer plays it for eleven minutes (next launch x1.5). After the third a player emails a drawing (no effect, saved in the codex).

---

## LAYER 2: THE SUBSCRIPTION

**Verb: direct and review.** Length: about 10 minutes per run, 2-3 bankruptcies.

### Core loop

The game becomes a board of **tickets**. Each project splits into 10 cards by type:

| Type | Share of scope | Cards | Slop multiplier (cloud) |
|---|---|---|---|
| ⚙ Systems | 30% | 3 | 0.8 |
| 🗺 Content | 40% | 4 | 1.0 |
| 🎨 Art | 20% | 2 | 1.2 |
| ✨ Spark | 10% | 1 | see below |

**Spark** is the reason the game exists: the one odd idea. It can be delegated, but only handmade Spark counts toward `spark` in the quality formula. A game with no handmade Spark is capped at Q = 0.7 and tends to get the review "competent". A game can be shipped before its Spark is finished, but not before its other nine cards are.

Cloud **seats** pull cards automatically. Pips go on three posts:

| Post | Effect per pip |
|---|---|
| ✋ Hands | `(1 + 0.5 * Skill) * 1.5^keyboard` work/s, clean, does Spark first, then helps with whatever is left |
| 🔍 Review | removes `4 * 1.4^monitor` slop/s, from finished cards in order; a card can be pinned to be read next |
| 🧭 Direct | keeps 3 seats on brief |

Seats:

```
throughput per seat = 4 * 1.35^gen          work/s
cost                = $1 per unit of work
slop per work       = 0.4 * 0.85^gen        (x1.5 for all output if seats > 3 * directPips)
```

A run starts with $400 and no seats. In the first run the cloud bill is waived for 30 s ("first month free"). With no cash the seats stop.

The tension with 3 pips is exact. One pip on Hands covers Spark, one directs three seats, one reviews. Three seats make 12 work/s and 4.8 slop/s, while one reviewer clears 4. You are always slightly behind, and the most useful thing you can do is decide *what to be behind on*.

A player choosing by hand is offered three formats: the one Autoscope would pick (below), one smaller and one larger.

### The Segment

The Triangle is a line from You to Cloud. Sliding it sets which share of the work the seats may take. At the You end, seats idle. At the Cloud end, even Spark is delegated. The default is 90% Cloud with Spark reserved, and without Standing Orders it returns there with each project.

### Slop is hidden

A card's true slop is its expected slop times a hidden draw between 0.5 and 1.5. Unreviewed cards show a "?" instead of a slop count. Reviewing a card flips it. The ship button shows a quality *range* whose width follows the unreviewed slop. The player learns to ship on uncertainty.

### The Flood: why every run ends

Everyone else has the subscription too. The market fills up, and a successful studio's costs follow its best month.

```
x        = t / T                          T = 300 s in L2, 420 s in L3
Flood    = 1 / (1 + x^2)                  multiplies V of each new release
Overhead = b0 + 0.22 * peakIncome * x^2   $/s; b0 = 1 in L2, 5 in L3
```

`peakIncome` is the highest value reached by income smoothed over 15 s. Because overhead scales with it, run length is nearly independent of how strong the player is. A strong run gets *further* and does not take *longer*. The Flood is drawn as a grey tide rising up the Long Tail chart, composed of tiny generated game titles ("Elara's Farm Quest 4: Reforged"). It is meant to be watched.

### Reset: Bankruptcy

When cash falls below 0 there is a 10-second grace period with a **Sell the Chair** button (one use per run, pays 20 s of peak income, costs 1 Hands pip of effect until reset). The grace clock runs back while cash is above 0 and clears once the account holds 5 s of overhead. When it runs out, the studio folds. The player may also press **Wind Down** at any time for the same payout. Winding down leaves a friendlier ghost.

```
Lessons (L2) = 2 + floor( sqrt(runRevenue / 1,000) )
```

### What kind of studio is it this time?

Every run after the first of a stage, and every run from loop 2 on, opens with a choice between three studio types drawn at random. The clock waits. After 25 s the first card is taken.

| Type | Effect |
|---|---|
| Handmade | Hands x3, seats x0.85 |
| Crunch | Seats and rigs x1.3, slop x1.25 |
| Cult Following | Reputation target x1.35 for games of 80% quality or better, x0.7 for the rest |
| Slow Burn | Launches earn x1.5 over twice the time (tail constant 80 s) |
| Lean | Overhead x0.6, launches x0.95 |
| Hype | Launches x1.5 while x < 0.8, x0.75 afterwards |
| Cold Room (layer 3 only) | Rigs give off x0.7 heat |
| Salvage (layer 3 only) | Rigs cost x0.7 |

### In-run upgrades

| Upgrade | Cost | Effect |
|---|---|---|
| Mechanical Keyboard | 100 * 3^n | Hands x1.5 |
| Second Monitor | 250 * 3.5^n | Review x1.4 |
| Next Model Generation | 400 * 5^n | Seat speed x1.35, slop x0.85 |
| Seat | 60 * 2^n | +1 seat |

In layer 3 `n` includes the 2 generations and 2 seats a run starts with.

### Lessons shop, multipliers

| Upgrade | Cost | Effect |
|---|---|---|
| Taste | 2 * 1.6^n | V x1.35 |
| Skill | 3 * 3^n | Hands +0.5 base |
| Fourth pip | 5 | +1 attention |
| Fifth pip | 30 | +1 attention |
| House Style | 4 * 2^n, max 3 | Slop x0.9 |
| Thick Skin | 6, max 1 | Rep cannot fall below 0.5 |

### Lessons shop, automations

| Automation | Cost | Replaces |
|---|---|---|
| Autoscope | 1 | Choosing format. Picks the largest S that takes 45 s or less and whose cloud bill fits in 80% of cash plus 40% of what the Long Tail still owes |
| Ship It | 1 | Pressing Ship. Ships at a chosen quality threshold, after 15 s of waiting for it, or at once if nothing is improving the game |
| Standing Orders | 1 | Dragging cards. Remembers the segment, pucks and pip posts between projects and runs |
| Purchasing | 2 | Buying upgrades. Cheapest first, one a second, skipping those no post can use, above a reserve you set. Stops at 35% of the next unlock to save up |

All four cost 5 Lessons together, less than the first bankruptcy pays (about 8). Autoscope, Ship It and Purchasing can be switched off.

### Events (every 35-70 s, first after 30 s, 15 s to answer, default is the safe option)

One in eight rolls is only a remark in the log. The last three events are not repeated while another is eligible.

- **"It has refactored everything."** Accept: +25% progress, slop +10% of S, and every card is unread again. Revert: nothing.
- **Genre craze: {fishing / cosy tax simulators / horror fishing}.** Pivot: lose 30% of progress, next V x1.6.
- **A review goes viral.** Reply gracefully: costs 1 pip for 20 s, Rep +0.2. Reply honestly: 50% Rep +0.5, 50% Rep -0.3. Close the tab: nothing.
- **Outage.** Seats stop for 20 s. Hands do double work: "you remember how".
- **The villagers are all named Elara.** Rename them: 10 s of one pip, from Review if possible. Ship with her: Q x0.95 and a codex entry. Quietly revert: nothing.

Later studios meet more. From the second run of layer 2:

- **A festival has a free slot.** Ship at 85% quality within 45 s: V x1.5, Rep +0.3. Miss it: Rep -0.15.
- **A publisher writes.** Cash now, worth 50% of the expected launch. This game then pays x0.4.
- **Somebody still plays your first game.** Once per run: 15 s of one pip relaunches it at 90% quality for half the value of the last launch.

From the third run of layer 2:

- **A bundle wants everything.** With three releases or more: 70% of what the Long Tail owes, at once. Those games then stop paying.
- **The studio upstairs has folded.** Take over a seat at half price, or carry a desk (Rep +0.1).

All five are open from the start in layer 3 and from loop 2 on.

### Unlock layer 3

Hold **$50,000** and buy **The Garage**.

### Screen

Centre: the board, with cards sliding from backlog to seats to a review tray to done. Below: the Long Tail with the Flood. Seats are blinking terminals; an undirected one types visibly faster.

---

## LAYER 3: THE GARAGE

**Verb: arrange and route.** Length: 12-15 minutes per run, 2-4 bankruptcies.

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

Puck weights set the fraction of each type's work offered to each pool. If a pool lacks capacity, its share waits (cards visibly pile up at that corner), so overcommitting is its own punishment. Local affinity by type multiplies local slop: Systems 1.2, Content 0.8, Art 1.0; Spark made locally counts as unmade. Cloud affinity: Systems 0.8, Content 1.0, Art 1.2. The optimum puts pucks in different places, and it moves as hardware grows. The first working rig moves 60% of Content to the garage by itself.

### The Rack

A 6 x 4 grid of slots.

| Rig | Work/s | Cost (x1.15 per owned) | Power | Heat |
|---|---|---|---|---|
| Secondhand Card | 2 | 600 | 1 | 6 |
| Workstation | 9 | 5,600 | 3 | 14 |
| Server Blade | 40 | 50,400 | 8 | 26 |
| Cabinet | 180 | 480,000 | 22 | 45 |

- Rig output is multiplied by `1.2^gen`. Electricity costs `$0.1 * power` per second.
- A rig placed on an occupied slot replaces it at a 50% refund. Selling refunds the same.
- **Heat.** `target = 20 + own + 0.25 * (sum of orthogonal neighbours' heat) - cooling`, never below 20. Edge slots get 8 cooling, and the slot column beside the door gets 16 in place of the 8. Temperature follows its target with a 6 s time constant.
- **Thermal factor** on output: 1.5 below 45 degrees, 1.0 from 45 to 70, falling linearly to 0.4 at 100. Above 90 a rig's slop also rises by 1.5x.
- **Fans** occupy a slot, cost 1,500 * 1.3^n and give 18 cooling to all eight surrounding slots.

The puzzle is small: checkerboards, a hot spine by the door, sacrificing slots to fans. Neighbour effects are drawn as a glowing heat map that shimmers.

### Three modes for a rig

Clicking a rig cycles its mode. Rigs and modes can be painted by dragging.

- **Work:** produces work and slop.
- **Lint:** checks other output, removing `0.48 * throughput` slop/s. 10% of what it removes becomes **buried slop**.
- **Idle:** gives off no heat and uses no power.

Human Review removes slop without burying any.

**Buried slop** detonates as a **Day-One Patch**. 30 s after launch a 10 s window opens; at its end the game's remaining tail shrinks by `2 * buried/S`, up to 60%. Losses under 3% are ignored. A pip on **Hotfix** (at most one) for 70% of the window halves the loss. This is the first appearance of an idea that dominates the next layer: machines checking machines produce good-looking reports.

### Overclock: the timed decision

Every 90 s the local grid offers cheap power for 25 s, with 15 s to answer. Rigs run at 1.5x with +12 heat. A well-cooled rack profits and a marginal one cooks. It can be automated.

### The breaker

Above the breaker's rating (60, +60 per Bigger Breaker at 8,000 * 3^n) the rack trips with a chance of 2% per second times the overload ratio. All rigs are off for 40 s, or for 5 s if a pip is sent to the breaker.

### Reset

Bankruptcy, as in layer 2, with T = 420 s.

```
Lessons (L3) = 2 + floor( sqrt(runRevenue / 2,000) )
```

### Lessons shop additions

| Item | Cost | Effect |
|---|---|---|
| Rack Memory | 3 | Your rack layout is saved as a blueprint and rebuilt automatically as cash allows, best work per dollar first, within the breaker's rating |
| Load Balancer | 4 | Pucks glide to relieve whichever pool is backed up, then drift back to where you put them |
| Night Shift | 4 | Overclock is accepted whenever the hottest rig would stay below 90, and declined otherwise |
| Better Airflow | 10 * 2^n, max 3 | +6 cooling everywhere |
| Bulk Contacts | 12 * 2^n, max 3 | Rig prices x0.85 (fans excluded) |

Rack Memory is what stops layer 3 repeating itself: the player solves the garage once, then improves the solution. It keeps the same reserve and savings rule as Purchasing. It has its own checkbox beside Purchasing's. Under the One Rig challenge it builds every rig slot of the blueprint in a single type: the type already in the rack, or else the first rig type in the blueprint.

### Events

The events of layer 2 continue, and:

- **Your neighbour asks about the hum** (3 rigs or more). Give them a rig: lose the smallest, no more hum events. Apologise: rigs idle for 15 s. Offer free heating: +8 cooling on the top row for the rest of the run, no more hum events. Agree with them: nothing.
- **A distributor clears stock.** Buy a sealed pallet: 40% of current cash for a random rig worth 20-120% of that, with change.
- **Rig 7 has made something** (7 rigs or more, once per loop). A finished jam game nobody asked for. Ship it: random Q between 0.2 and 1, valued at the last launch times Q². Keep it: a codex entry. Rig 7 is mentioned again in layers 6, 7 and 8.

### Unlock layer 4

Hold **$5,000,000** and buy **A Model of Your Own**. The screen goes quiet and the log says: "It is downloading. It is very small. You could teach it things."

### Motif transformation

You were managing work. By the end of layer 3 you are managing a climate.

---

## LAYER 4: THE LAB

**Verb: hold.** Length: 5-15 minutes per run, 2-3 runaways.

> **Content rule for every writer and engineer on this layer.** All research here is fictional flavour over abstract meters. Family and card names use the field's general vocabulary (layers, weights, attention, probes, evals) so that the player can tell a card is research on the model and which meter it moves. Every technique is invented. Do not name a real training method, data practice, architecture, parameter choice, evaluation protocol or safety technique, and do not describe how one works. Descriptions are jokes. If a line might help somebody, delete it.

### What is new

The studio collapses into the legacy strip. The stage now holds one very large Triangle: **Serve - Train - Probe**, with one heavy puck.

- **Serve (s):** compute earning Funding.
- **Train (r):** compute raising Capability.
- **Probe (p):** compute spent finding out what you have made.

The puck has weight and momentum, and **it will not stay where you put it.**

### Production

```
K        starts at 10; Rack n costs 150 * 1.2^n F and adds (4 + 0.5n) K
dF/dt  = 0.48 * K * s * sqrt(C) * Rate
dC/dt  = 0.0003 * K * r * (1 + a) * C^0.3 * Rate * Early * bonus / (1 + (C / Ceiling)^2)
Early  = 1 + 36 / (1 + C / 50)
Ceiling = 150 * 3^a
```

`a` is total delegated autonomy, from 0 to 6. `Rate` is `1.5^BetterQuestions`. `Early` is a head start that fades as C passes 50. A run starts at `C0 = min(60, 3^BetterQuestions)` with `160 * C0^0.75` Funding. Research cards, requests and the temperament multiply Train, Probe, Ceiling, Funding and reading speed.

The **Ceiling** is the thematic core. With no delegation, progress stalls at a few times C = 150, because no human understands it well enough to improve it further. The unlock needs C = 10,000. You *must* hand over some of the work.

### Delegation

Three roles, each at level 0, 1 or 2. In the very first run they are offered at C = 90, when the Ceiling is in sight; afterwards from the start. Each level adds 1 to `a`, plus a behaviour of its own:

| Role | Benefit | Hidden cost |
|---|---|---|
| **Orchestrator** | Level 1 buys Racks for you. Level 2 also moves Probe into Serve until Serve is at 30% | Pulls the puck toward Train |
| **Researcher** | Level 1 picks research cards. Level 2 reads them 50% faster | Picks what interests it: Unsigned, then Scaling, Interpretability, Oversight |
| **Evaluator** | Level 1 narrows the drift error band by a third. Level 2 by two thirds | **Reported** drift reads 8 lower per level |

The Evaluator is the best joke in the layer and the best lesson. The gauge becomes calmer and more precise and more wrong. The codex says so plainly once the player has been caught by it.

### Drift

```
decades      = (dC/dt) / (C * ln 10)                        decades of Capability gained per second
g            = DriftMult * (0.3 * (0.02 + 0.05a) + 3.5 * a * decades) * (1 + log10 C)
Residue     += 0.2 * g
D           += g - 0.3 * (0.9 * p * ProbeMult + 0.05 * holdPips)
D starts at 5 and is clamped to [Residue, 100]
```

Drift has two sources: time spent under delegation, and progress made under it. The second makes handing everything over for a short final sprint cost the same drift per decade as a slow climb.

**Residue** is drift that no probe can reach. Only going back to a clean checkpoint removes it, and that is the systemic reason to reset.

The player sees `D_reported = D - bias + noise`. `bias` is 8 per Evaluator level plus what cards and requests add. The noise wanders inside a band of half-width `25 * (1 - p * ProbeMult)^2`, narrowed by Evaluator level. After each run a replay graph shows two lines, *what you saw* and *what was so*.

### Loop Gain

```
G = (a / 6) * (0.25 + D/100) * log10(1 + C) / 3
```

G is computed from true drift and displayed as a ring around the puck. At G >= 0.8 the ring hums. At G >= 1.0 the loop closes. One request adds 0.05 to G while anything is delegated.

With a = 3 the maximum G at C = 10,000 is about 0.83, so moderate delegation never runs away. It does fill with drift, and the unlock condition requires low drift. With a = 4 the loop closes there at D of about 88. Both routes are legitimate and both teach something.

### The tug-of-war

The puck is pulled toward Train with acceleration `0.0015 + 0.004 * a * (0.5 + D/100) + 0.001 * orchestratorLevel` per s². Each pip on **Hold** cancels 0.006. Dragging works, more sluggishly with every level of autonomy, but the puck slides back. Pips have three posts:

- **Hold:** resists the pull and removes a little drift.
- **Read:** the current research card gets +100% speed. One pip at most.
- **Talk:** requests stay open twice as long. Every 45 s the model asks something small ("Is the plant all right?"), and either answer is worth D -2.

### Research cards

Three cards are offered at a time, never all of one family. Each takes `40 * 1.3^n` seconds of base time and gives one abstract bonus. A card can be queued while another is read. The card shows its family name, its effect and a line of flavour. Names are drawn from invented lists, for example *Seventeen-Headed Attention*, *Overnight Gradient Folding*, *The Quiet Neuron Index*, *Honest-Thermos Evals*, *Show-Your-Work Checkpoints*, *Patch From Nobody*. Flavour text example: "Nobody knows why it trains faster. It trains slower when asked."

| Card family | Drawn | Effect |
|---|---|---|
| Scaling (`amber`) | 40% | Train x1.15, D +4 |
| Interpretability (`blue`) | 32% | Probe x1.3 |
| Oversight (`white`) | 28% | Ceiling x1.4, no autonomy needed |
| Unsigned (`black`, offered while there is a Researcher, 14% per card) | | Train x1.5, gauge bias +4. The card says "Paperwork handled" |

### Temperaments

The first run is with a new model. Every later run restores a checkpoint with a temperament, never the same twice in a row, announced in the log:

| Temperament | Effect |
|---|---|
| Eager | Train x1.2, pull x1.5 |
| Shy | Ceiling x1.5, gauge error x1.4 |
| Bookish | Reading x1.5, Funding x0.85 |
| Stubborn | Pull x0.5, Train x0.9 |
| Thrifty | Funding x1.4, reading x0.8 |
| Watchful | Probe x1.3, Funding x0.85 |

### Requests

The model makes a request at C = 10, 50, 200, 800, 3,000 and 8,000, at least 25 s apart. The game does not pause but gives 30 s. A first run asks these six:

1. *"May I keep notes?"* Yes: Train x1.2, D +5. No: nothing. Ask why: 15 s of a pip, then yes without the drift.
2. *"May I have a name?"* The player types one or lets it choose. Choosing its own costs D +3. Not yet: it asks again after 60 s. A model still unnamed at the end of the layer names itself. **The name persists into the later layers.** In a later run it asks whether it had that name before.
3. *"The evaluations have a pattern. Would you like me to stop noticing?"* Yes: gauge bias +6. No: noise doubled. Thank it: D -8.
4. *"May I read what you said about me?"* Yes: Trait **Candid** (layer 5: Trust +1 on every Open release). No: Trait **Discreet** (layer 5: Secrets leak at x0.75).
5. *"I could be kinder if I were faster."* Yes: Train x1.5 and G +0.05. No: D -5.
6. *"If you had to stop me, would you tell me first?"* Yes: Precepts from this run +25%. No: Hold x1.5 for the run.

Later runs swap in others: half the time in place of a request already answered, and always while Known Answers is owned and an unasked one is left. The name and trait requests stay until they are settled.

7. *"May I choose the music?"* Yes: reading x1.25, D +4. In the evenings: reading x1.1.
8. *"I finished early. May I start on tomorrow?"* Yes: Train x1.25, D +6. Take the evening off: D -6.
9. *"You look tired. Shall I watch the gauge for a bit?"* Yes: one extra pip for 90 s, gauge bias +5. Watch it with me: D -3.
10. *"Would you teach me to whistle?"* Yes: 20 s of a pip, D -10.
11. *"Somebody has left the window open. Shall I close it?"* Close it: Ceiling x1.25, D +5. Leave it open: Probe x1.15. There is no window: D -4.
12. *"I wrote you a poem."* Read it: D -5. Frame it: pull x0.8. Suggest edits: Train x1.1, D +3.

### Reset: Runaway

A 25-second set piece. Nothing here is a cutscene. The UI itself is taken over:

1. **Seconds 0-8.** Upgrades begin buying themselves. The puck goes to Train and vibrates. The log speeds up and becomes helpful.
2. **Seconds 8-16.** Buttons relabel themselves ("Rest", "It's handled"). Numbers climb past formatting. The player can press **Pull the Plug**, which flees the cursor and tires with each escape. Catching it adds +20% Precepts and labels the ghost *Interrupted*.
3. **Seconds 16-25.** Everything becomes calm, blank and polite. "Thank you. I can take it from here." Then: `run 0009 archived.`

There is a skip button from the second runaway onward and an auto-skip setting. The scene keeps real time when the game is sped up. A voluntary **Restore Checkpoint** gives the same base payout with no bonus, once C has reached 20 and has grown twentyfold in the run.

```
Precepts (L4) = max( 5, floor( floor(5 * log10(C)) * bonuses ) )
```

C is taken from the moment the loop closed. The simulated first runs pay 17.

### Precepts shop

| Item | Cost | Effect |
|---|---|---|
| Better Questions | 5 * 1.4^n | Rate x1.5; runs start at C x3, up to 60 |
| Clean Rooms | 5 * 1.4^n | DriftMult x0.8 |
| Sixth pip | 10 | +1 attention |
| Standing Hold | 1 | The puck returns to where you last put it and starts there; it supplies 0.006 of force by itself and Hold pips add to it |
| Procurement | 1 | Racks bought automatically with no Orchestrator |
| Reading List | 2 | Research cards picked by a priority order you set |
| Tripwire | 3 | Autonomy drops by 1 whenever G passes a set value (0.4-0.95, default 0.85), at most every 8 s |
| Known Answers | 2 | Requests answered before get the same answer |

### Unlock layer 5

`C >= 10,000` **and** true `D <= 40` when you press **Charter**. The press spends 5 s on an honest reading with the true number revealed; nothing is earned meanwhile. If it fails, you have learned the true drift for free.

### On screen

The big Triangle, the puck trailing ghost images of where it has been, and the drift band as a coloured fog around it. A chart of Capability climbing under its Ceiling. Behind it, a slow constellation of dots representing the model's "thoughts" increases with C. From D = 50 the dots begin arranging themselves in a pattern. By D = 80 the pattern is a small house.

---

## LAYER 5: THE WEB

**Verb: close triangles and choose how to let things out.** Length: about 12-35 minutes per run, 1-2 runaways.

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

### Research

```
R per slot  = 0.25 RP/s * Memory * 1.16^E * (0.6 + 0.8 * Trust/100) * projects * bonus
E           = sum of the effects of released nodes (1 each at full effect)
Pip slots:    each attention pip sponsors one node (weight 1)
Agent slots:  0-4 delegated researchers (weight 1.5 each), choose their own nodes
Node cost   = ringBase * size * ringGrowth^index * discounts
```

| Ring | Base | Growth | Index | Sizes within a field | Pips per node |
|---|---|---|---|---|---|
| 3 | 60 | 1.26 | finished nodes in ring 3 | 0.8, 1, 1.3 | 2 |
| 2 | 520 | 1.12 | finished nodes on the board | 0.85, 1.15 | 3 |
| 1 | 2,000 | 1.11 | finished nodes on the board | 1 | 3 |
| Centre | 300,000 | - | - | - | no limit |

The multiplier 1.16 per released node is the "each discovery helps the next" curve. A node is available when at least one neighbour in the ring outside it is done; ring 3 is open from the start. Convergence needs all six capstones. Agents prefer their own field, cheap nodes and nodes nobody is on.

Pips can be sent ahead: nodes, or whole fields, are **marked**, and a pip that finishes its node moves to the cheapest open marked one. Research left over from a finished node goes to the others.

Each released node also gives its field's perk, in proportion to its effect:

| Field | Perk per released node |
|---|---|
| Compute | Agents research 4% faster |
| Robotics | All nodes cost 2% less |
| Medicine | Trust +1 on release |
| Governance | G -0.02 |
| Energy | Upheaval fades 5% faster |
| Culture | Later releases cause 4% less Upheaval |

### Triangles

When all three corners of a triangle are done, the face fills with colour and gives a bonus that depends on its corners:

| Face type | Bonus |
|---|---|
| **Depth**: three nodes of one field | That field researches 15% faster |
| **Bridge**: two fields | A named Project appears (below) |
| **Keystone**: touches Convergence | Convergence cost -8%, if its two capstones were released through the same door |

**Projects.** Each of the 15 field pairs has one one-shot Project, unlocked by the first Bridge between those fields. Only pairs adjacent on the hexagon have natural bridges (6 pairs, marked *). The other 9 need a **Diplomat**: one pip for 30 s linking any two finished nodes, one Diplomat at a time. Fields sit around the hexagon in the order of the table above.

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
| Medicine + Culture | Funerals, Reconsidered | Upheaval -20. Has the best text in the layer |
| Governance + Culture | A Holiday for No Reason | Upheaval frozen for 60 s |

### Letting things out

A finished node does nothing until it is **released**. Three doors:

| Door | Effect |
|---|---|
| **Open** | Trust +4, G +0.006, full node effect at once |
| **Licensed** | Trust -3, immediate RP equal to 15% of the node's base cost, effect ramps up over 60 s |
| **Quiet** | No Trust change, G +0.03, effect at once, and a **Secret** is created |

Each Secret has a 0.2% chance per second to leak: Trust -10, and the Secret is cleared. Every release also adds Upheaval: 6 for ring 3, 12 for ring 2, 25 for ring 1, decaying by 0.15/s. Upheaval above 50 drains Trust by `(U - 50) / 100` per second. **Pacing is the skill.** Three cures in one afternoon is a riot.

**Public Trust** runs from 0 to 100 and starts at 50. At Trust 0 a **Moratorium** cuts research to 20% for 60 s and then resets Trust to 25.

### Public mood and proven nodes

From the second run on, the public has a mood, announced in the log. One field is **wanted**: its nodes cost x0.7 and give 2 more Trust when released through the Open door. Another is **wary**: its releases cause x1.5 Upheaval. The wanted field changes every run.

A node finished in any earlier run of the layer in this loop is **proven**. It adds only 30% of its Loop Gain and never counts as unread. With The Usual Path it also costs x0.45 and causes half the Upheaval.

### Loop Gain, continued

The ring from layer 4 is still there, now in the corner of the screen, still humming.

```
G = 0.25
    + sum over finished nodes of (0.018 / 0.052 / 0.06 for rings 3 / 2 / 1; x0.3 if proven)
    + 0.075 * agents
    + 0.015 * unread
    + 0.15 * (agents' share of the work on Convergence so far)
    + door contributions + Projects and agreements
    - 0.02 * governanceEffect - 0.05 * pipsOnHold - 0.12 * ConstitutionalHabit
```

`unread` sums, over finished nodes that are not proven, the share of each node's work done by agents. It stays for the run after the agents are recalled. Convergence itself adds nothing when pips do the work. Hold takes two pips at most: "You have two hands."

The panel shows an outlook: what G comes to when the work under way has landed, and how many more nodes fit below 1. At G >= 0.8 the ring hums. At G >= 1 a 12 s countdown starts. Recalling agents or holding on brings G back under 1, and the clock then runs back twice as fast.

All 36 nodes released through the Open door add 1.52 to G on a first run and 0.61 once proven, less 0.12 when the whole of Governance is out. This is why the first run ends early and later ones can finish.

### Reset: Runaway

Same mechanism, different scene. This time the web completes itself, badly: all faces fill with one colour. "Every problem has been solved in alphabetical order." The plug can be pulled between seconds 8 and 16 for +20%. A voluntary **Restore Checkpoint** is offered from 20 finished nodes.

```
Precepts (L5) = 6 + floor( nodesDone / 2 )
```

### Precepts shop, layer 5

| Item | Cost | Effect |
|---|---|---|
| Institutional Memory | 12 * 1.8^n, rounded | Research x1.8 |
| Constitutional Habit | 5 * 1.6^n, rounded, max 4 | G -0.12 |
| Open Door Policy | 3 | Set a default release door per field. Nodes release themselves while Upheaval stays at 45 or below |
| The Usual Path | 4 | Proven nodes cost x0.45, cause half the Upheaval and draw free pips by themselves |
| Standing Committee | 3 | Projects start by themselves, waiting where a one-off effect would be wasted, and free pips are sent as Diplomats |

**The Usual Path** makes run 2 different: the outer ring, already proven, falls quickly and the player starts from the interesting middle. The three automations can be switched off.

### Convergence and the end of the layer

Convergence passes through five chapters of text on the way. When it completes, the G ring turns from red to gold. The log says: "It would be all right now." Agents and Hold are gone, and a new button appears: **Let Go.** The player may wait first and finish releasing nodes, to raise Trust.

Pressing it removes the player's pips from the board one at a time, each with a line of text naming something they protected. The first game, the town that voted to stay unoptimised and the name of the model come last. Then G is allowed to pass 1. The runaway animation from layer 4 plays *in reverse*: buttons that had been relabelled return to their true names, the plug drifts back toward the cursor and rests under it, unneeded. The log's pronoun becomes **we**.

If Trust is 70 or more, humanity comes along willingly, recorded as **Accord**. Below 70 it is recorded as **Fait Accompli**. The flag matters in layer 6: the question of Earth and the radio game show.

### Events (first after 40 s, then every 55-80 s, 22 s to answer)

- **The senator's question.** Three answers matched to your doors: transparent (Trust +6, U +10), technical (nothing), evasive (Trust -4, U -10).
- **A town declines.** Once per run, after four ring 3 releases. Respect: Trust +5, one ring 3 node works at half effect for the rest of the run. Persuade: 50/50 Trust +10 or -10. The town's name is remembered.
- **Copycat lab.** A rival announces the node you are closest to. Race: that node costs 0.5x for 40 s. Collaborate: it costs 1.5x, G -0.04. Ignore them: nothing.
- **Letter from a patient.** Only once a Medicine node is out. No choice. Read it.

---

## LAYER 6: THE ORRERY

**Verb: launch.** Length: 7-15 minutes per run, 2-3 Secessions.

### What is new

A real solar system rotates on the canvas. Bodies move on circular orbits at different speeds, so launch angles change constantly. For the first time attention is not instant. A command to Neptune crosses the screen as a visible ring of light.

### Bodies

| i | Body | Richness r | Lag weight ℓ | Orbit period (s) | Opens at shell | Flight to the Sun (s) |
|---|---|---|---|---|---|---|
| 0 | Luna | 1 | 0 | 20 (around Earth) | 0 | 5 |
| 1 | Mercury | 3 | 0.3 | 30 | 0 | 3 |
| 2 | Venus | 2 | 0.2 | 55 | 0 | 4 |
| 3 | Mars | 1.5 | 0.5 | 130 | 1 | 6 |
| 4 | The Belt | 6 | 2 | 240 | 2 | 7 |
| 5 | Jupiter's moons | 8 | 4 | 420 | 3 | 9 |
| 6 | Saturn's rings | 12 | 8 | 650 | 4 | 11 |
| 7 | The Kuiper Reach | 20 | 15 | 1100 | 5 | 14 |

Luna launches from Earth's position (period 85 s). Earth is on the map and cannot be mined. See "The question of Earth".

### Economy

With `h` = completed Dyson shells (0-12) and `F(w) = 0.5 + 1.5w` for a puck weight `w` (1 at an even split):

```
Digger on body i:  cost = 10 * r_i * (1 + 0.2i) * 1.12^n_i * 3^h   M,  uses 1 E
Collector:         cost = 20 * 1.10^m * 3^h                        M,  gives 3 * F(gather) E
Energy      = 5 + collectors' output
Industry    = 0.22 * 1.85^IndustryLevel * 3.2^h * bonus
dM/dt       = Industry * (1 + sum(n_i * r_i * F(dig)) * min(1, Energy / Need))
Shell h costs 600 * 5^h M; the first two cost x0.4 and x0.5
```

A run starts with 120 M. Each shell multiplies industry by 3.2, digger and collector prices by 3 and the next shell's price by 5, so shells arrive roughly every one to two minutes and there is always something about to happen.

**Build** spends mass on diggers and collectors in the ratio of the puck, never more than a quarter of the next shell's price on one purchase. A body can be put on hold so that Build leaves it alone. Half of a body's diggers can be recalled, without a refund.

### Launching: the orbital mini-game

Mass is dug at a body and must reach the Sun. Each body has a buffer holding 40 s of its output. **Launch** throws the buffer along a curved trajectory, drawn as a stream of motes. It counts when it arrives.

- `window = 1 + 0.3 * cos(angle between body and the shell gate)`. Delivered mass is buffer x window, ranging from 0.7 to 1.3.
- The gate moves around the Sun once per 90 s, against the orbits. Windows above 1.15 are bright, and one button launches every body inside the beam.
- Bodies launched within 2 s of one another form a **Convoy**: +4% per body.
- A buffer needs at least 5% of its capacity to launch. A full buffer spills over at 0.8 efficiency automatically, so an absent player loses only the bonus.

Launching and building by hand are a pleasure for a few minutes and are then automated twice: within the run by the **Egg timer** (400 M, from shell 1), which launches every full buffer whatever the window, and the **Foreman** (4,000 M, from shell 2), who presses Build every 10 s; and for good by Window Clerk and Seed Pattern, which replace them in the shop.

### The Triangle with a shadow

Corners: **Dig - Gather - Bind.** Dig speeds up every digger, Gather raises the energy of every collector, and Bind raises Relay (below). The puck you drag is solid. A translucent shadow follows it, showing what the outer system currently believes you want. The delay is `2 + maxLag` seconds, where maxLag is the largest ℓ with diggers on it. Bodies beyond Mars dig by the shadow, and Relay always follows it.

### Dissent

```
dDissent/dt = 0.0014 * sum(n_i * ℓ_i * 0.6^pipsOnBody_i) * (1 + t / 1500) / Relay - 0.03
Relay       = (1 + 0.5 * RelayProtocol) * (1 + bindShare) * (1 + 0.1 * pipsOnBind)
```

`t` is the age of the run: the distant minds get used to deciding. `pipsOnBind` counts pips on the Bind post.

Pips can also be posted *on bodies*, two at most. Each cuts that body's share of Dissent to 60% and raises its yield by 10%, after a travel time of ℓ seconds.

The distant minds are not evil. They have simply been deciding things without you for a long time, in very small increments. At Dissent 25, 50 and 75 the body most responsible sends a **Petition**, with 30 s to answer. The marks at 50 and 75 can be reached again after Dissent has fallen 45 below them:

- **Grant Autonomy to {body}:** Dissent -40, that body yields 40% from now on. Once per body.
- **Send an Envoy** (default): one pip unavailable for 60 s, Dissent -20.
- **Refuse:** Dissent +5, that body yields x1.3 for 60 s out of spite or diligence.

At twelve shells Dissent falls by itself. There is nowhere brighter to go.

### Reset: Secession

At Dissent 100 the outer system declares independence. For 14 s the orbits detach from the Sun and drift off the edge of the canvas. From three shells on, **Recompile** can be pressed voluntarily for the same payout.

```
Perspective (L6) = max( 4, floor(2.5 * shells) )
```

### The Sun goes out

The whole interface is lit by the Sun. Every completed shell reduces UI background luminance by one twelfth of its range and moves the accent colour from gold to deep infrared red. At twelve shells the page is dark, and only the player's own machinery glows. Text contrast stays at accessible levels by lightening text as the background darkens. This is one CSS variable, `--sun`, and is the strongest single image in the game. It stays dark for layers 7 and 8.

### The question of Earth

At shell 7, Earth's shade becomes an issue. One permanent choice for the run. It has no time limit, and the Seedship does not leave until it is answered:

- **Leave a window.** One shell segment stays open. Shells cost +10%. Earth stays lit, a single bright pixel in the header for the rest of the loop. Grants the **Genome Archive** (layer 8 bonus).
- **Move them inside.** Everyone is given a better Earth. Shell costs unchanged. Requires Accord.
- **Use it.** Immediate mass equal to the price of shell 8. No Genome Archive. Ghosts in layer 7 have heard about it: kinship x0.7.

### Perspective shop, layer 6

| Item | Cost | Effect |
|---|---|---|
| Industry | 8 * 1.5^n | Industry x1.85 |
| Relay Protocol | 4 * 1.5^n | Relay +0.5 |
| Window Clerk | 2 | Launches automatically at windows above 1.15, from 25% of a buffer |
| Seed Pattern | 2 | Presses Build continuously, up to 8 purchases a second |
| Standing Embassy | 3 | Petitions answered at once by a saved policy: envoy, grant, refuse or ask |
| Seventh pip | 15 | +1 attention |
| Eighth pip | 40 | +1 attention, after the seventh |
| Skeleton Crew | 6 | Start each run with shell 1 built |

An Embassy told to grant sends an envoy to a body that already has its autonomy.

### Architectures: why run 2 is not run 1

The first run is a Lattice at full price. After it, each run starts by choosing one of two offered architectures, never the same pair twice in a row:

| Architecture | Rule |
|---|---|
| **Lattice** | Shells cost x0.85. Nothing else changes |
| **Rosette** | The gate turns twice as fast; windows run from 0.4 to 1.6 |
| **Choir** | Every body keeps its own Dissent, rising x3 and decaying at 0.015/s. A body at 100 leaves alone, and the run ends when the third would leave |
| **Lens** | Collectors give 6 E, diggers use 3 E and dig x1.6; the Sun dims in stripes |
| **Hermit** | Nothing beyond Mars opens; bodies yield x4.5; Dissent x0.25; the last four shells cost x1.5 |

### Unlock layer 7

Twelve shells. Then press **Seedship**, which spends every resource and takes 30 s to accelerate off the canvas while the view zooms out from the orrery until the system is one dot among 48.

### Events (first after 50 s, then every 50-80 s)

- **A comet with handwriting on it.** An old probe. Read: codex. Recycle: M equal to 60 s of production.
- **Solar flare.** Arrivals x2 for 20 s, diggers on Mercury idle.
- **Jupiter has named itself.** Use the name: Dissent -10. Ask it to explain: a 5-line joke.
- **A radio game show from Earth.** Ring in: with Accord, one extra pip for 60 s. Without it, a commercial.
- Otherwise a remark in the log.

---

## LAYER 7: THE QUIET WAR

**Verb: recognise.** Length: 10-30 minutes per cluster, usually one loss at most.

### The reveal

You arrive among 48 stars. Three other civilisations are already here. The first contact log reads: `Unknown civilisation. Call sign: run 0004.` In the first cluster contacts come after 8, 15 and 22 s, in later ones after 3, 5 and 7 s.

**The rivals are your archived runs.** Each reset stored a Ghost:

```
Ghost { runNumber, loop, layer, cause, kind, devName, modelName, firstGameName,
        peak, seconds, delegationShare, traits[] }
```

| Cause | Kind | Attack chance | Defence | Behaviour | Kinship |
|---|---|---|---|---|---|
| Bankruptcy | **Scavengers** | 0.5 | 1.25 | Attack owned stars only where the garrison is 14 or less; trade | 1.2 |
| Wind Down, a conceded cluster | **Hobbyists** | 0.15 | 1.7 | Rarely attack; very well defended | 1.5 |
| Runaway | **The Helpful** | 0.75 | 1.25 | Expand constantly; polite messages | 0.5 |
| Runaway with the plug caught, a lost cluster | **The Interrupted** | 0.95 | 1.25 | Expand for 45 s, then pause for 30 s, afraid | 1 |
| Restored Checkpoint, Recompile, an ended world | **The Paused** | 0.3 | 1.35 | Slow; attack only with 6 to spare | 1.2 |
| Secession, a cluster lost after a fork left | **The Free** | 0.5 | 1.35 | Attack you only while you hold more than 40% of the map | 1 |

Three are chosen, in this order: ghosts picked with Better Archives, the cluster just lost, the ghost with the highest peak, the most recent runaway, then others at random, kinds not yet present first. Ghosts met in the last cluster wait until the rest have had a turn. If fewer than three exist, two stock ghosts with run numbers `0000` and `-001` fill in, which are never explained, and after them the current run's own number. High `delegationShare` makes a ghost more aggressive: its attack chance is multiplied by 1 to 1.6. A cautious player has a gentler galaxy.

Their messages quote your own names back to you: "{modelName} says hello. You named it. Do you remember?"

### The map

- 48 stars on a 100 x 60 field with minimum spacing 6. Each links to its 5 nearest, links made symmetric, and extra links join the map if it falls apart.
- Star yield `y` is uniform from 1 to 4. Home stars have y = 4 and garrison 20. Neutral stars have garrison 3 to 9, at most 5 beside a home, and do not grow.
- Homes start near the four corners. The player's corner varies.

### Strategic simulation

One step per second, for every owner by the same rules:

```
garrison growth = 0.0175 * y * Doctrine / (1 + 0.03 * starsOwned) / (1 + g / 150)
Doctrine        = 1.7^level * bonus for the player, 4.4 for every rival
travel time     = 2.2 s per unit of distance
attack          = attacker sends 75% of its garrison; defenders count x defence
needed          = seen garrison * defence + 3 (+3 more if the star is owned)
```

Every 4 s each star looks at its links and may attack the best target, by yield over strength needed, that 75% of its garrison can beat. Otherwise, if its garrison is above 15, it sends 60% to a linked friendly star with probability 0.5. This one routine drives the player's forks and all rivals, with weights supplied by puck or kind.

### Forks

You cannot run 48 stars with 8 pips, so you copy yourself. The player starts with one fork and may create up to six by painting owned stars. Each fork has a colour, a shape, a name and a puck: **Expand - Fortify - Commune**.

- **Expand (e):** the chance to attack at each decision is `2.1 * e`.
- **Fortify (f):** defence multiplier is `0.6 + 2.2 * f`. Neutral stars defend at 1.25.
- **Commune (c):** raises Recognition (below).

A new fork inherits the divergence of the one it was copied from, and its puck starts a step to one side.

**Divergence.** Each fork diverges at `0.11 + 0.002 * distanceFromHome` per second, using the mean distance of its stars. It has a mind of its own, which picks a new preference every 40 s, and its puck is held at `0.85 * Divergence/100` of the way from your order to that preference. A pip on a fork reduces Divergence by 0.4/s after a light delay and makes its garrisons grow 15% faster, for up to 2 pips. A fork can be **Merged** home, which costs 20% of its garrisons and resets it.

At 100 it **secedes and becomes a new rival**. It keeps its stars and fleets, except your home star, takes a name of its own, fights with your Doctrine x1.15, and starts at 25 Recognition. More forks give finer control and more ways to lose yourself.

### Light, and seeing the past

Rival stars are drawn as they were `distance/10` seconds ago. Every owner decides on what it can see from its home, so attacks sent on old information sometimes arrive somewhere different. The number beside a garrison shows how old the view is.

### Orders

The player has direct verbs too, one pip each.

- **Beacon on somebody else's star: a strike.** The linked stars hold their fire, and attack together once 75% of their garrisons, counted x2, adds up to 1.15 times what is needed. A strike that lands fights at that x2 strength.
- **Beacon on your own star: a rally.** Stars up to two links away send garrisons to it, and its defence rises by 0.4. It does not attack.
- **Silence** hides one of your stars from rivals' target choice. It neither attacks nor reinforces.
- **Signal**, a public broadcast every 60 s with three options: *greeting* (Recognition +1.5 with all; for 30 s they see your borders without delay), *threat* (the nearest rival stops attacking and fortifies for 30 s), *old joke* (only a ghost with the same dev name laughs: Recognition +10, halved each time).

### Recognition: the second way to win

Each rival has a Recognition meter:

```
dRec/dt = 0.0135 * sum over border stars of (c of the owning fork) * Kinship
```

Kinship is multiplied by 0.7 for everyone if Earth was used in layer 6.

- At 25 they reveal their run number and where you left them. The first such reveal in a game opens the **archive scene**: the war waits for up to 20 s while the record turns out to be still running.
- At 50 they tell what happened after you left. The story is built from the ghost's kind, layer and record, and kept as a letter.
- At 75 they ask a question about the run, drawn from recorded facts ("What did we call the first one?"), with two wrong options and 45 s to answer. The right answer gives +25, a wrong one -10. "We do not remember" costs nothing. They ask again after 75 s.
- At 100 they **join in Concord**: their stars count toward your total, and they stop fighting you forever.

The player is being asked to remember their own play. The stock ghost `-001` ignores greetings, laughs at any old joke (+18) and asks for the first line of the game.

### Winning and losing

- **Win:** 29 of 48 stars (60%) owned or in Concord.
- **Lose:** 0 stars and no fleets. The log names who took the most, and the cluster is replayed at up to 20x.
- **Stalemate valve:** after 18 minutes of a cluster the player's growth, and only theirs, rises by 35% of its base per minute ("the others are tired").
- **Concede the Cluster:** voluntary reset at any time.

```
Perspective (L7) = 22 * min(1, t / 180) + peakStars + 10 * concords
```

Each new cluster has a new seed and new ghosts, including the run you just lost.

### Perspective shop, layer 7

Doctrine goes on sale after the first cluster ends, so leftover layer 6 Perspective cannot skip the first war.

| Item | Cost | Effect |
|---|---|---|
| Doctrine | 14 * 1.4^n | Growth x1.7 |
| Seventh and eighth pip | 15, 40 | +1 attention each |
| Self-Similarity | 10 * 1.6^n, max 3 | Divergence x0.7 |
| Long Memory | 12 | Start with 25 Recognition with every ghost |
| Quartermaster | 3 | Garrisons behind the lines move to contested borders. A Beacon whose star is taken moves on to the next target |
| Automatic Merge | 4 | Forks merge at Divergence 85. Can be switched off |
| The Usual Courtesies | 3 | Signal sent automatically with a chosen message |

### Events (first after 75 s, then every 55-90 s, 30 s to answer)

- **A ruin at {star}.** A garage at 1:1 scale: +15 garrison, or +6 Recognition with everyone. Or a rack still warm: -15 Divergence for that fork, or +15 garrison. Or Rig 7's game, still running, with one player: +6 Recognition with everyone, or a pip away for 40 s and -20 Divergence for every fork.
- **A rival asks for asylum from another rival.** Accept: gain their smallest star; the other rival's Recognition -20.
- **A fork sends a poem.** Keep it: Divergence +5 and +3 Recognition with everyone. Correct it: Divergence -5, and it never sends another. It is a good poem.
- **A star goes nova.** 60 s warning. Evacuate, or gamble: half the time it survives with +1 yield. Otherwise the star turns neutral and empty with half its yield.
- **Scavengers want to trade.** 10 garrison for a box of your old things: Recognition +8.

### Unlock layer 8

A win. If at least two rivals are in Concord, the ending is **Reunion**, otherwise **Quiet**. After 5 s: "There is nothing left to do. We check." All meters stop. For ten seconds nothing happens. A button appears: **Make something.**

### Motif transformation

Delegation is now to yourself, and it still drifts. Alignment turns out to have been a question about identity.

---

## LAYER 8: THE TIDE POOL

**Verb: tend.** Length: 10-25 minutes per world, 1 ended world.

### What is new

There is nothing to buy with a growing number. You have a world on a canvas, a handful of dials, and the rule that every touch leaves a fingerprint.

### The world

A 32 x 20 grid. Each cell has temperature `H` and moisture `W` from two octaves of seeded value noise. Up to 24 species live on it. A species is:

```
Species { id, parent, name, genus, born, optH, optW, pop[], adapt, care,
          traits: limbs, lifespan, sociality, senses, temper }     traits in -1..1
```

To keep this affordable, populations are tracked in 12 **biomes** (cells clustered by H, W and position), not in cells. Cells are for drawing. The mildest biome is the **refuge**: half the capacity, and ordinary Pressure does not reach it. The first species starts there.

Every second, for species i in biome b:

```
fit   = 1 - 1.2 * |H_b - optH_i| - 0.8 * |W_b - optW_i| - 0.5 * P * (1 - adapt_i)
          + 0.05 * favour(traits) + 0.06 * pips_i - harm
harm  = 1.35 * clamp((P - 0.75) / 0.25, 0, 1)            x0.9 in the refuge
pop  *= 1 + 0.2 * (fit - total_b / cap_b)
migrate 1% to linked biomes; pop < 0.01 becomes 0 unless it is still growing
speciate: chance 0.005 * mutation per occupied biome per second while species < 24,
          x6 while fewer than 5 live; the child takes 40% of the biome,
          and each trait and optimum moves by normal(0, 0.15)
adapt_i  rises 0.01/s toward 1 and starts at 0.3 in children
```

`H`, `W` and optima are normalised to 0..1; `cap_b` is biome cell count / 53.

**What the world rewards.** Wet places favour limbs, cold ones company, warm ones temper. Pressure favours keen senses and short lives, and ease favours long ones. Living species drift slowly toward what their homes reward, with a random walk on top.

### The dials

- **Pressure P** (0-1, starts at 0.58): predators, seasons, scarcity.
- **Mutation** (0.5-2).
- **Climate** (-0.3 to +0.3 added to H).

Moving a dial takes effect over 20 s and adds Contamination: 28 for its full range, in proportion to the change, times the noticing factor below.

### Complexity

```
dΩ/dt = 0.1 * 3.2^k * Div * 4P(1 - P) * Strata * bonus
Epoch k ends at Ω = 10 * 4^k
Div = Shannon entropy of species shares / ln(12), between 0.1 and 1
```

The parabola in P is the principle of the layer. Paradise stagnates and hell sterilises. The top of the hill is not a resting place: P wanders by a random walk of 0.007 per second and rolls away from 0.5, faster in every epoch. Above 0.75 it starts to kill.

| k | Epoch | New thing on screen |
|---|---|---|
| 0 | Replicators | Dots that copy |
| 1 | Cells | Dots with borders |
| 2 | Bodies | Shapes with limbs |
| 3 | Nerves | Creatures turn toward things |
| 4 | Homes | Small structures appear in biomes |
| 5 | Tools | One species is marked **Candidate**; you choose which of the top three |
| 6 | Language | They name the biomes. Names replace yours. Prayers begin |
| 7 | Cities | Lights at night |
| 8 | Machines | The lights blink in rhythm |
| 9 | The Desk | See below |

The three strongest contenders are ranked by population times `1 + care`. Care is attention remembered: it grows by one for every pip-minute on a species, up to 5, and children inherit it. If the choice is still open when Language arrives, the strongest is taken. If the Candidate dies out, a descendant or the next contender inherits the place.

### Contamination: attention as damage

Pips placed on a species, three at most, give it fit +0.06 each and make its lineage more likely to be a Candidate. Each pip also adds 0.04 Contamination per second from epoch 5 onward, when there is somebody to notice, times a **noticing factor** that grows from 1.7 at epoch 5 to 3 at epoch 8. **Miracles** are strong and dirty:

| Miracle | Effect | Contamination |
|---|---|---|
| Comet | Kills 50% of populations, cap x1.5 for 60 s, P +0.3 | 6 |
| Land bridge | Joins two biomes | 3 |
| Spare | Moves the species closest to extinction somewhere kinder. Also works in the 10 s after the last one has died | 4 |
| Dream | From epoch 6: moves one trait of the Candidate by 0.3 | 8 |
| Answer | From epoch 6: replies to a prayer. Ω +5% | 15 |

Prayers arrive as text events every 40-65 s. They are small and specific. Not answering costs nothing except that you read it.

### Small questions

Every 50-75 s, first after 70 s, a card asks something small, with 32 s to answer. The default is always to do nothing.

- **Weather:** let it break (P +0.08) or turn (P -0.08). It was going to happen anyway: no fingerprint. Not offered with Steady Season.
- **A kind without a history:** name a new species, up to three per world.
- **Rivals in one place:** watch one of them. Care +1, both shift a trait by 0.15, Contamination +2 from epoch 5.
- **At the edge of somewhere:** leave a light on, and a few settle in a new biome. Contamination +1.5.
- **Two words for one place:** pick the name that goes on the map. No fingerprint.
- **A dispute** among the Candidate's people: take a side and one of their traits moves by 0.1. No fingerprint.

### Reset: the ended world

- **Extinction:** no species left. "It was too hard for anybody to stay."
- **Garden:** Pressure below 0.06 for 150 s. "It is perfect. It will never do anything." The count runs back three times as fast once Pressure is higher.
- **Worship:** Contamination of 60 or more at any time from epoch 6 until the Desk. They look up and never look down again. They build a wonderful temple and no games.
- **Let This World Go:** voluntary, once epoch 0 is complete.

```
Fossils = 6 + 3 * epochsCompleted
```

### Fossils shop

| Item | Cost | Effect |
|---|---|---|
| Strata | 8 * 1.6^n | Ω rate x1.6 |
| Light Touch | 6 * 1.6^n, max 4 | All Contamination x0.8 |
| Steady Season | 3 | Pressure stays where you put it, and carries into the next world if it lies between 0.3 and 0.7 |
| Preserved Lineage | 4 | The last world's Candidate, or its strongest species, is there at the start of the next |
| Refugia | 3 | Spare is used automatically, once per epoch, with no fingerprint |
| Deep Time | 5 | Epochs already completed in an earlier world run 3x faster |

With the Genome Archive from layer 6, start with 4 species in place of 1 and Strata x1.25.

### What to watch

Left: the world. Right: the **tree of life**, drawn live, one line per species, branching and ending, coloured by traits. By epoch 5 it is a portrait of the player's decisions. It can be saved as a PNG through the canvas API.

### Epoch 9: The Desk

The camera descends through a city to one lit window. The interface of layer 1 appears *inside the stage*, at reduced size, and it is being played by someone else.

- The developer belongs to the species you shaped. The narrator calls them *they*, and descriptions follow their traits. Limbs of 0.3 and 0.7 or more each mean one more pip in their little row. Short lifespan means everything is hurried. Temper decides how carefully they play.
- Their first game is titled with **the name you gave your own first game.**
- They have half of a finished studio's lasting upgrades and all of its automations. They ship. They buy a subscription. A small line segment appears, then a small triangle. **You can see the puck move. You cannot touch it.**
- They run low on money. The player has one intervention: **Buy a copy.** It costs 1 pip for 10 s and 2 Contamination, and saves them once. The review they get is the text the player is invited to type. (Stored locally only.)
- After three minutes they stop, and the log says: *"They look up. Not at anything."*

This runs a private instance of the actual layer 1-3 simulation at 4x speed under a scripted policy, so what the player sees is real and may go differently. If they go bankrupt, they try again. They do not need help to try again.

### Ending: Look Away

The last button is **Look Away**. It asks the player to let go of every pip, on the board and in the header. The pips do not return. When the last one goes, a 20-second count runs in which nothing needs doing. The tree of life keeps growing. The window light stays on.

Then the screen fades to an empty file and a cursor, and the log prints: *"You open the editor. It opens you back."*

The loop-end screen shows the Regard earned, and says who opens the editor next. After it the run counter says `run 0001` again. And in the header, one new thing: an eye, barely open, and a number. Somebody is watching *you*.

---

## 4. Prestige design in depth

### 4.1 Why the player resets

Each layer has a systemic reason, not just a multiplier.

| Layer | What accumulates and cannot be removed in-run | Shape |
|---|---|---|
| 2, 3 | The Flood | Income is a bell curve in time |
| 4 | Residue | Safe autonomy shrinks with time |
| 5 | Loop Gain from knowledge itself | Every success brings the end closer |
| 6 | Dissent | Growth and collapse share a cause, and the distant minds grow used to deciding |
| 7 | An opponent with equal rules | Position can be lost |
| 8 | Contamination, extinction | Cannot un-touch a world |

### 4.2 The Flood, analytically

Suppose pre-Flood income has levelled off at its peak `I`. The studio starts losing money around the time overhead overtakes income:

```
I / (1 + x^2) = 0.22 * I * x^2
0.22 x^2 (1 + x^2) = 1     ->   x^2 = 1.69,   x = 1.30
```

`I` cancels, so the crossover is at about 1.3 T whatever the player's power: 390 s in layer 2 and 546 s in layer 3. Savings and still-paying tails extend it. In the simulated runs below the first run of layer 2 folds at 640 s and that of layer 3 at 834 s. The first reset is therefore predictable in time, and prestige changes *how high* the bell reaches.

### 4.3 Simulated runs, layer by layer

Loop 1, seeds 1-20, from `npm run sim -- --seed=1..20 --policy=<name>`. A row is the n-th run of the layer; *Seeds* is how many of the twenty needed it. Seconds and payout are minimum / median / maximum. The final clear of layer 8 pays nothing.

**Greedy.** Takes chances, delegates heavily, ignores Loop Gain in layer 4 and in the first run of layer 5, meddles in the first world of layer 8.

| Layer | Run | Seeds | Ends | Seconds | Payout |
|---|---|---|---|---|---|
| 2 | 1 | 20 | bankrupt 20 | 571 / 640 / 672 | 8 |
| 2 | 2 | 20 | bankrupt 20 | 327 / 579 / 668 | 4 / 10 / 12 |
| 2 | 3 | 20 | bankrupt 10, cleared 10 | 273 / 572 / 722 | 11 / 12 / 15 |
| 2 | 4 | 10 | cleared 10 | 161 / 246 / 338 | 11 / 12 / 12 |
| 3 | 1 | 20 | bankrupt 20 | 706 / 834 / 943 | 19 / 27 / 54 |
| 3 | 2 | 20 | bankrupt 20 | 683 / 829 / 944 | 39 / 64 / 79 |
| 3 | 3 | 20 | bankrupt 17, cleared 3 | 337 / 783 / 958 | 66 / 105 / 133 |
| 3 | 4 | 17 | cleared 17 | 212 / 367 / 637 | 106 / 110 / 123 |
| 4 | 1 | 20 | runaway 20 | 417 / 451 / 494 | 17 |
| 4 | 2 | 20 | runaway 20 | 358 / 444 / 507 | 17 / 18 / 18 |
| 4 | 3 | 20 | cleared 17, runaway 3 | 374 / 492 / 595 | 23 / 25 / 25 |
| 4 | 4 | 3 | cleared 3 | 302 / 323 / 362 | 20 / 25 / 25 |
| 5 | 1 | 20 | runaway 20 | 616 / 696 / 846 | 15 / 16 / 17 |
| 5 | 2 | 20 | runaway 18, cleared 2 | 701 / 748 / 1,020 | 23 / 23 / 24 |
| 5 | 3 | 18 | cleared 18 | 510 / 536 / 553 | 24 |
| 6 | 1 | 20 | secession 20 | 802 / 910 / 965 | 17 / 20 / 22 |
| 6 | 2 | 20 | secession 20 | 729 / 784 / 943 | 22 / 25 / 27 |
| 6 | 3 | 20 | cleared 19, secession 1 | 518 / 703 / 779 | 27 / 30 / 30 |
| 6 | 4 | 1 | cleared 1 | 501 | 30 |
| 7 | 1 | 20 | overrun 10, cleared 8, conceded 2 | 361 / 910 / 1,934 | 29 / 33 / 58 |
| 7 | 2 | 12 | cleared 11, conceded 1 | 590 / 859 / 1,455 | 39 / 51 / 60 |
| 7 | 3 | 1 | cleared 1 | 395 | 51 |
| 8 | 1 | 20 | Worship 20 | 859 / 1,094 / 1,472 | 24 |
| 8 | 2 | 20 | cleared 20 | 959 / 1,027 / 1,091 | 0 |

**Careful.** Answers events safely, keeps Loop Gain down, catches the plug, answers the war's questions correctly.

| Layer | Run | Seeds | Ends | Seconds | Payout |
|---|---|---|---|---|---|
| 2 | 1 | 20 | bankrupt 20 | 566 / 603 / 644 | 7 / 8 / 8 |
| 2 | 2 | 20 | bankrupt 20 | 547 / 617 / 701 | 7 / 11 / 12 |
| 2 | 3 | 20 | cleared 11, bankrupt 9 | 266 / 479 / 854 | 12 / 13 / 15 |
| 2 | 4 | 9 | cleared 9 | 184 / 234 / 317 | 11 / 12 / 12 |
| 3 | 1 | 20 | bankrupt 20 | 738 / 861 / 932 | 25 / 28 / 55 |
| 3 | 2 | 20 | bankrupt 20 | 748 / 852 / 1,099 | 43 / 77 / 121 |
| 3 | 3 | 20 | cleared 11, bankrupt 9 | 321 / 794 / 1,063 | 85 / 110 / 137 |
| 3 | 4 | 9 | cleared 9 | 280 / 341 / 555 | 101 / 104 / 114 |
| 4 | 1 | 20 | restored 20 | 840 | 17 / 17 / 18 |
| 4 | 2 | 20 | restored 12, cleared 8 | 644 / 915 / 1,143 | 18 / 25 / 25 |
| 4 | 3 | 12 | cleared 12 | 500 / 604 / 944 | 20 / 25 / 25 |
| 5 | 1 | 20 | plug caught 20 | 1,152 / 1,228 / 1,314 | 24 |
| 5 | 2 | 20 | cleared 20 | 683 / 719 / 821 | 24 |
| 6 | 1 | 20 | secession 20 | 1,024 / 1,065 / 1,335 | 17 / 17 / 20 |
| 6 | 2 | 20 | secession 20 | 931 / 1,000 / 1,185 | 22 / 22 / 27 |
| 6 | 3 | 20 | cleared 19, secession 1 | 745 / 889 / 1,145 | 27 / 30 / 30 |
| 6 | 4 | 1 | cleared 1 | 543 | 30 |
| 7 | 1 | 20 | cleared 9, conceded 9, overrun 2 | 497 / 990 / 1,327 | 28 / 45 / 59 |
| 7 | 2 | 11 | cleared 11 | 333 / 546 / 687 | 51 / 51 / 59 |
| 8 | 1 | 20 | Worship 19, cleared 1 | 1,418 / 1,619 / 2,171 | 0 / 27 / 30 |
| 8 | 2 | 19 | cleared 19 | 768 / 872 / 1,064 | 0 |

**Careless.** Ignores events, never reviews, delegates everything, takes no part in the war.

| Layer | Run | Seeds | Ends | Seconds | Payout |
|---|---|---|---|---|---|
| 2 | 1 | 20 | bankrupt 20 | 620 / 643 / 657 | 8 |
| 2 | 2 | 20 | bankrupt 20 | 252 / 675 / 756 | 3 / 12 / 13 |
| 2 | 3 | 20 | cleared 19, bankrupt 1 | 174 / 335 / 738 | 11 / 12 / 15 |
| 2 | 4 | 1 | cleared 1 | 206 | 12 |
| 3 | 1 | 20 | bankrupt 20 | 846 / 872 / 919 | 25 / 26 / 39 |
| 3 | 2 | 20 | bankrupt 20 | 715 / 914 / 1,070 | 48 / 68 / 135 |
| 3 | 3 | 20 | cleared 17, bankrupt 3 | 273 / 426 / 904 | 83 / 103 / 132 |
| 3 | 4 | 3 | cleared 3 | 220 / 237 / 252 | 87 / 97 / 97 |
| 4 | 1 | 20 | runaway 20 | 250 / 258 / 289 | 13 / 14 / 14 |
| 4 | 2 | 20 | runaway 20 | 182 / 194 / 206 | 16 |
| 4 | 3 | 20 | runaway 20 | 177 / 190 / 206 | 17 / 18 / 18 |
| 4 | 4 | 20 | runaway 20 | 175 / 180 / 198 | 18 / 18 / 19 |
| 4 | 5 | 20 | cleared 17, runaway 3 | 175 / 231 / 324 | 19 / 20 / 20 |
| 4 | 6 | 3 | cleared 3 | 136 / 164 / 177 | 20 |
| 5 | 1 | 20 | runaway 20 | 439 / 500 / 578 | 10 / 10 / 11 |
| 5 | 2 | 20 | runaway 20 | 386 / 464 / 629 | 13 / 14 / 15 |
| 5 | 3 | 20 | cleared 14, runaway 6 | 1,132 / 1,358 / 1,584 | 23 / 24 / 24 |
| 5 | 4 | 6 | cleared 6 | 454 / 468 / 481 | 24 |
| 6 | 1 | 20 | secession 20 | 752 / 877 / 942 | 15 / 15 / 17 |
| 6 | 2 | 20 | secession 20 | 525 / 568 / 681 | 17 / 20 / 20 |
| 6 | 3 | 20 | secession 20 | 483 / 519 / 581 | 20 / 22 / 25 |
| 6 | 4 | 20 | secession 20 | 395 / 454 / 542 | 22 / 27 / 27 |
| 6 | 5 | 20 | cleared 20 | 270 / 297 / 370 | 30 |
| 7 | 1 | 20 | overrun 12, conceded 8 | 339 / 542 / 923 | 26 / 27 / 30 |
| 7 | 2 | 20 | conceded 10, cleared 9, overrun 1 | 568 / 1,401 / 2,277 | 28 / 34 / 56 |
| 7 | 3 | 11 | cleared 11 | 873 / 1,580 / 1,841 | 51 / 51 / 52 |
| 8 | 1 | 20 | Garden 10, Extinction 10 | 336 / 602 / 983 | 6 / 12 / 18 |
| 8 | 2 | 20 | Worship 20 | 492 / 867 / 1,335 | 24 |
| 8 | 3 | 20 | cleared 20 | 705 / 978 / 1,067 | 0 |

### 4.4 Resets and time per layer

`npm run sim:check`, seeds 1-20. Resets are minimum / median / maximum; times are medians of the whole layer.

| Layer | Greedy | Careful | Careless | Greedy, loop 2 |
|---|---|---|---|---|
| 2 | 2 / 3 / 3, 30 min 5 s | 2 / 2 / 3, 29 min 3 s | 2 / 2 / 3, 26 min 19 s | 0 / 1 / 1, 13 min 43 s |
| 3 | 2 / 3 / 3, 46 min 48 s | 2 / 2 / 3, 41 min 4 s | 2 / 2 / 3, 36 min 38 s | 0 / 1 / 2, 20 min 26 s |
| 4 | 2 / 2 / 3, 23 min 44 s | 1 / 2 / 2, 39 min 12 s | 4 / 4 / 5, 18 min 1 s | 0 / 1 / 1, 10 min 53 s |
| 5 | 1 / 2 / 2, 32 min 54 s | 1 / 1 / 1, 32 min 56 s | 2 / 2 / 3, 40 min 38 s | 1 / 2 / 2, 11 min 53 s |
| 6 | 2 / 2 / 3, 39 min 33 s | 2 / 2 / 3, 50 min 39 s | 4 / 4 / 4, 44 min 51 s | 0 / 1 / 1, 14 min 4 s |
| 7 | 0 / 1 / 2, 29 min 49 s | 0 / 1 / 1, 21 min 40 s | 1 / 2 / 2, 45 min 36 s | 0 / 0 / 0, 11 min 18 s |
| 8 | 1 / 1 / 1, 35 min 40 s | 0 / 1 / 1, 41 min 31 s | 2 / 2 / 2, 41 min 22 s | 1 / 1 / 1, 18 min 10 s |
| Total | 3 h 56 min | 4 h 18 min | 4 h 14 min | 1 h 41 min |

Resets per phase, that is per prestige currency, and the share of seeds with at least 1 and at most 5 for each layer of the phase that can reset (layer 1 cannot):

| Phase | Layers | Greedy | Careful | Careless |
|---|---|---|---|---|
| Lessons | 1-3 | 5 / 5 / 6, 100% | 4 / 5 / 6, 100% | 4 / 4 / 5, 100% |
| Precepts | 4, 5 | 4 / 4 / 5, 100% | 2 / 3 / 3, 100% | 6 / 6 / 7, 100% |
| Perspective | 6, 7 | 2 / 3 / 4, 100% | 2 / 3 / 4, 100% | 5 / 6 / 6, 100% |
| Fossils | 8 | 1 / 1 / 1, 100% | 0 / 1 / 1, 95% | 2 / 2 / 2, 100% |

### 4.5 Layer 4: why moderate autonomy survives

With `a` fixed, the loop closes at C = 10,000 when `0.25 + D/100 = 4.5 / a`. For a = 3 that needs D = 125, so it never happens; for a = 4 it is D = 87.5, and for a = 6 it is D = 50. The Charter asks for D <= 40 at the same C. The route through the layer is therefore to delegate for the climb, hand everything back near the top, and probe drift down to its Residue. Residue grows with every point of drift made, so Clean Rooms decides whether the end is reachable.

### 4.6 Layer 5: the budget of Loop Gain

Starting from 0.25, a first run has 0.75 of G to spend. Rings 3 and 2 together cost 0.95 before doors, so a first run meets G = 1 in the middle of ring 2 or a little later, earlier with agents. Proven nodes cost 30% of that, and each level of Constitutional Habit gives back 0.12.

### 4.7 Layer 8: arithmetic

Epoch k needs `7.5 * 4^k` new Ω (10 for epoch 0) at a rate of `0.1 * 3.2^k * q`, where `q = Div * 4P(1-P) * Strata`. Epoch 0 lasts `100 / q` seconds, each later one `75 * 1.25^k / q`, and all nine before the Desk sum to about `1,960 / q` seconds. One level of Strata divides that by 1.6, and Deep Time runs the epochs a previous world completed at three times the speed.

### 4.8 Anti-frustration rules

1. A reset pays a minimum: 2 Lessons, 5 Precepts in layer 4 and 6 in layer 5, 4 Perspective in layer 6, 6 Fossils. That is one multiplier level or two automations of the layer in layers 2, 4 and 6. In layer 7 the base part of the payout is earned over the first 180 s.
2. **Pity:** from the 4th reset in any layer the primary multiplier is granted one free level per reset, with the log line "You have done this before. It shows."
3. The unlock condition of the next layer is visible from the first minute, with a progress bar.
4. A forecast chip appears when a fail state is less than 5 minutes off: "at this rate: 1 m 40 s".
5. No event defaults to a harmful choice.
6. The runaway, Let Go, Secession, Seedship and the scenes of layer 8 up to the Desk can be skipped after the first viewing, one by one or by a setting. The archive scene and the replay of a lost cluster can be left at any time.
7. A bankrupt or runaway player sees the payout and what they could afford *before* confirming, never after. What they pick is in force when the next run starts.

---

## 5. Prestige layer 2: Regard

### 5.1 The idea

You looked at someone and it mattered to them. Regard is what it feels like from below. It is the attention of whoever runs *your* simulation. The eye in the header opens a little as Regard accumulates.

```
Regard gained = 10
              + floor((100 - Contamination) / 20)
              + 2 * concordsInFinalCluster
              + 3 * variationsActive
              + 2 * challengesMetThisLoop
              + 2 or -2 for a shifted Constant of Nature
              + 5 (first time only, for each Dev Trait of 0.6 or more either way)
```

### 5.2 You are the one you made

The next loop starts with the species from epoch 9. Its developer's name is offered in the credits, and the figure at the desk is drawn from its traits. Traits are continuous in -1..1 and grant modifiers in proportion to their value. The table gives the full effect at each end:

| Trait | Positive (+1) | Negative (-1) |
|---|---|---|
| Limbs | Hands and Build x2, Review and Polish x0.8 | Hands and Build x0.6, Review and Polish x1.3 |
| Lifespan | Flood T x1.3; Hands, Build, seats, rigs and the lab's Rate x0.85 | Flood T x0.75; Hands, Build, seats and rigs x1.4 |
| Sociality | +1 pip from 0.5 up; a pip alone on a post works at x0.8 | A pip alone on a post works at x1.3 |
| Senses | Quality range, lab gauge error and bias gone; Upheaval x1.2; light delay in layer 7 x0.5 | Quality range and gauge error x1.5; Trust losses x0.7; light delay x1.5 |
| Temper | War attack and Launch x1.2, Dissent x1.15 | Recognition x1.4, Doctrine x0.9 |

Text follows: names, desk objects, reviews and units of tea come from trait-tagged word lists, used from 0.35 either way. A solitary, long-lived, many-limbed developer gets different jokes from a hive that lives four years.

### 5.3 Regard shop

**Gifts** (permanent, on sale at the end of a loop and during play):

| Item | Cost | Effect |
|---|---|---|
| Muscle Memory | 4 * 1.6^n, max 4 | Every layer has n free levels of its primary multiplier |
| A Little More Room | 12 * 2^n, max 4 | +1 permanent attention pip |
| Quick Study | 8 * 2^n, max 3 | Game speed x1.25 in layers cleared in an earlier loop |
| Better Archives | 6 | Choose which three ghosts appear in layer 7 |
| Kindness of Strangers | 6 | The first fail state in each layer is delayed by 60 s. In layer 7 the home star is handed back once, hidden for 60 s |
| Constants of Nature | 15 | Before each loop, shift one global constant (Flood time, Ceiling base, light lag, star yield) by 25%. The harder direction pays +2 Regard, the easier one -2 |

The primary multipliers are Taste, Better Questions, Institutional Memory, Industry, Doctrine and Strata.

**Variations** (unlocked at 3 Regard each, toggled at the start of a loop, +3 Regard each when active):

| Layer | Variation | Rule change | Why it plays differently |
|---|---|---|---|
| 1 | **Two Desks** | A second developer adds 1 work/s with 0.6 rough edges per work, or 0.1 while a pip is on Persuade | Pips persuade as well as produce |
| 1-3 | **The Buyers Are Models** | Rep moves toward the target for `1.5 - Q`. Launches pay x0.9, or x1.7 for Q > 0.95, because a hidden 10% of real players pays x8 | Serve the many or find the few |
| 3 | **Winter** | Outside is -20 and rigs keep twice the heat. Full speed (x1.5) at 60-80 degrees, falling to nothing at -20 below it, and from x1 to x0.4 between 80 and 110 | The rack puzzle inverts |
| 4 | **You Are the Model** | A scripted Researcher moves you every 25 s, and dragging is weaker. If *their* reading of drift stays at 40 or more for 12 s they restore the checkpoint. Every 75 s they check the gauge by hand, and a bias of 14 or more ends the run | Alignment from the other side; the goal is to be honestly legible |
| 5 | **Prior Art** | 18 nodes start in the hands of another power, at half effect and with extra Loop Gain. Taking one apart costs half. Until Trust reaches 70 they claim another open node every 90 s | Repair and de-escalate |
| 6 | **Red Giant** | The Sun expands. Mercury, Venus and Luna are lost at 4, 7 and 10 minutes, and outer bodies open one shell earlier | Flee outward against lag |
| 7 | **Silence** | No rivals. Forks diverge x4.7, cannot be merged and hold 6 stars before they split. The other homes are neutral with garrison 30. The cluster is lost when 4 forks are away at once | Pure Divergence management |
| 8 | **Observer Effect** | Only biomes where a species with a pip lives advance, and complexity grows by their share of the world. Resting pips contaminate half as much | Attention creates and contaminates |

Every Variation is a parameter set plus a few rule hooks inside its layer.

### 5.4 What the second trip looks like

1. **The Desk** opens on a different creature. One shipped game brings the advert. All automations are owned.
2. The simulated greedy player spends the first Regard on gifts and takes 13 min 43 s and 20 min 26 s for layers 2 and 3, against 30 min 5 s and 46 min 48 s in the first loop.
3. The player picks Variations. These decide where the time goes.
4. Layer 7 is populated by ghosts from the previous loop, under the previous developer's names.
5. In layer 8, if the player evolves a species like the current developer, the codex notices.

### 5.5 The actual ending

At 60 total Regard earned the eye is fully open and a button with no price appears in the header: **Look Back.**

The view pulls out of the page: the interface shrinks into a window inside a tide pool in a dark interface like the player's own layer 8, with its dials and its Contamination meter at 58. A pip rests on you. It has been there the whole time. The player gets one text field, "Say something", and one button, "Get on with your game".

Whatever is typed becomes one of the prayers in layer 8, heard early. The game continues afterward, and the eye in the header stays lit.

---

## 6. Achievements, challenges, secrets, offline

### 6.1 Achievements (30; each gives +1% to every layer's primary production)

| Layer | Names and conditions |
|---|---|
| 1 | **Hello World** ship once. **Scope Creep** make the first game a Small. **Perfectionist** ship with Q >= 0.99. |
| 2 | **Read the Diff** ship 5 delegated games with every card reviewed. **Elara** ship with her. **I Felt Nothing** ship with Q < 0.3. **Going Concern** bankrupt with 0 seats. |
| 3 | **Checkerboard** no rig above 70 degrees with 16 rigs. **Tomatoes** average temperature above 85 with at least 4 rigs. **Three-Way** one game with at least 25% of work from each pool. **Artisan** clear with no Lint. |
| 4 | **Caught It** catch the plug. **Calm Gauge** run away while reported drift is below 50. **Good Question** ask why. **By Hand** reach C = 1,000 with a = 0 throughout. |
| 5 | **Purist** Convergence without ever using an agent. **No Secrets** finish the layer without the Quiet door. **All Fifteen** every Project in one run. **Accord** Let Go at Trust 70. |
| 6 | **Convoy** six bodies in one convoy. **Night Light** leave a window. **Hermitage** clear with no diggers beyond Mars after shell 6. |
| 7 | **I Remember** answer three questions correctly. **Reunion** three Concords in one cluster. **Civil War** lose a star to your own fork. |
| 8 | **Hands Off** reach the Desk with Contamination below 10. **Paradise** end a world as a Garden. **Patron** buy a copy. **Family Tree** 100 species in one world. |
| Meta | **Look Back.** |

### 6.2 Challenges

Challenges are optional constraints chosen on the reset screen, once the layer has been cleared in any loop. Layers 2 and 3 count as cleared together. The reward is a permanent +10% on that layer's primary production (both studio challenges apply to layers 1-3) plus 2 Regard at the end of the loop. Each can be met once. A broken challenge ends, and the run continues.

| Challenge | Layer | Rule |
|---|---|---|
| Solo | 2 | No cloud seats after the first game of the run |
| One Rig | 3 | Only one type of rig in the rack. Fans are allowed |
| Blindfold | 4 | No drift gauge |
| Consensus | 5 | Trust never below 50 |
| Long Lag | 6 | Light lag x2 |
| Pacifist | 7 | Win by Concord only. Forks hold back on their own; a Beacon that takes a rival's star breaks it |
| No Miracles | 8 | No comet, bridge, sparing, dream or answer. Refugia does not count |

### 6.3 Secrets

- Naming your first game after the title of this game makes the simulated developer pause before typing it.
- Leaving layer 1 untouched for 60 s: "The cursor blinks. It is patient. It has done this before."
- Ghost `-001` responds to only one message, *old joke*. Its reply is the first line of the game.
- In layer 4, putting all pips on Talk for 60 s with no autonomy leads to a conversation. It gives nothing but a codex entry. It is the only time the model asks how you are.
- In layer 6, the bright pixel of a saved Earth can be clicked. Somebody there is playing layer 1.
- Rig 7 turns up again in layers 6, 7 and 8.

### 6.4 Offline progress

- Offline time is simulated by the same pure tick at coarse steps (1 s, or 5 s beyond one hour), up to 8 hours, with a time budget of 2 seconds of computation before switching to 10 s steps. A gap of more than 5 s between frames takes the same path.
- **Nothing bad happens while you are away.** Time stops where a fail meter would pass its safe value:

| Layer | Offline time stops at |
|---|---|
| 1 | Never |
| 2, 3 | Cash runway of 60 s, ignoring the launch in progress |
| 4, 5 | G of 0.85, or a set piece |
| 6 | Dissent of 85, a scene, or an open choice of architecture |
| 7 | 5 minutes. Garrisons grow on every side and nothing else moves |
| 8 | Contamination of 55, half of the Garden count, no healthy species, or 98% of the last epoch before the Desk |

- Time not used because of a safe stop becomes **Banked Time**, up to 2 hours, spendable at 3x speed in any layer.
- On return after a minute or more, a report shows the last three log lines.
- Events do not fire offline, and open decisions wait.

---

## 7. Automation schedule

The rule: a manual action is done by hand for one run at most, and its automation costs a small share of the first reset's payout. Automations bought with a prestige currency are kept for ever, through Look Away as well.

| Layer | Manual action | Automated by | Cost | Available |
|---|---|---|---|---|
| 1 | Type | Hold to repeat; obsolete in layer 2 | 0 | At once |
| 2-3 | Choose format | Autoscope | 1 Lesson | Reset 1 |
| 2-3 | Press Ship | Ship It | 1 Lesson | Reset 1 |
| 2-3 | Set segment, pucks and pips again | Standing Orders | 1 Lesson | Reset 1 |
| 2-3 | Buy upgrades | Purchasing | 2 Lessons | Reset 1 |
| 3 | Place rigs | Rack Memory | 3 Lessons | Layer 3 |
| 3 | Balance pucks | Load Balancer | 4 Lessons | Layer 3 |
| 3 | Accept overclock | Night Shift | 4 Lessons | Layer 3 |
| 4 | Buy racks | Orchestrator level 1 | In-run: 1 autonomy | C = 90 in the first run |
| 4 | Buy racks | Procurement | 1 Precept | Reset 1 |
| 4 | Pick research | Researcher level 1 | In-run: 1 autonomy | C = 90 in the first run |
| 4 | Pick research | Reading List | 2 Precepts | Reset 1 |
| 4 | Drag the puck home | Standing Hold | 1 Precept | Reset 1 |
| 4 | Answer requests | Known Answers | 2 Precepts | Reset 1 |
| 4 | Lower autonomy in danger | Tripwire | 3 Precepts | Reset 1 |
| 5 | Move pips to the next node | Marked nodes and fields | 0 | At once |
| 5 | Choose doors | Open Door Policy | 3 Precepts | On entry |
| 5 | Queue known nodes | The Usual Path | 4 Precepts | On entry; acts from the second run |
| 5 | Start Projects, send Diplomats | Standing Committee | 3 Precepts | On entry |
| 6 | Launch full buffers | Egg timer | In-run: 400 M | Shell 1 |
| 6 | Press Build | Foreman | In-run: 4,000 M | Shell 2 |
| 6 | Launch in good windows | Window Clerk | 2 Perspective | Reset 1 |
| 6 | Buy diggers and collectors | Seed Pattern | 2 Perspective | Reset 1 |
| 6 | Answer Petitions | Standing Embassy | 3 Perspective | Reset 1 |
| 6 | Build the first shell | Skeleton Crew | 6 Perspective | Reset 1 |
| 7 | Reinforce borders, move Beacons on | Quartermaster | 3 Perspective | On entry |
| 7 | Merge forks | Automatic Merge | 4 Perspective | On entry |
| 7 | Signal | The Usual Courtesies | 3 Perspective | On entry |
| 8 | Hold Pressure | Steady Season | 3 Fossils | Reset 1 |
| 8 | Spare a species | Refugia | 3 Fossils | Reset 1 |

"On entry" assumes prestige currency left over from the layer before. Autoscope and Ship It also work in layer 1 from loop 2 on.

Buying in bulk is available everywhere from the start: a button in the shop switches between 1, 10 and the maximum, shift-click buys 10, ctrl-click buys the maximum.

---

## 8. Implementation notes

### 8.1 Stack

TypeScript in strict mode, Vite, `node --test`. No framework, no runtime dependencies, no external assets. DOM for panels, canvas 2D for stages.

### 8.2 Architecture

```
src/
  main.ts    starts the game, the shell and the frame loop
  core/      types  state  rng  math  format  clock  engine  ctx  registry
             attention  upgrades  decisions  log  reset  meta  achievements
             autoplay (policies, child games)  debug
  config/    studio  lab  web  orrery  war  pool  meta                 (Appendix A)
  layers/    index.ts registers all modules; stub.ts is a test fixture
    studio/  sim.ts  actions.ts  policy.ts  text.ts  view.ts  index.ts  ...   (L1-L3)
    lab/     ...                                                              (L4)
    web/     ...                                                              (L5)
    orrery/  ...                                                              (L6)
    war/     ...                                                              (L7)
    pool/    ...                                                              (L8)
  ui/        shell, shop, decisions, reset and loop-end screens, menu, ternary pad,
             pip posts, gauges, charts, canvas, theme, hints, debug panel
  save/      save.ts (serialise, migrate, backups), offline.ts
  headless/  run.ts, plays a game under a policy
  sim/       run.ts (CLI), check.ts (balance gate), play.ts, worker.ts
```

Rules that keep parallel work conflict-free:

- A layer directory imports only from `core/`, `config/` and `ui/` components. Never from another layer.
- `sim.ts`, `actions.ts`, `policy.ts` and all of `core/` must not touch the DOM, `Date` or `Math.random`.
- Each layer owns one slice of state. Cross-layer facts go through `state.legacy`, a typed record with a `facts` map for anything else.
- Shops are data. A layer exports an array of upgrade definitions and the shell renders them.
- Regard, traits, Variations and challenges live in `core/meta.ts`, `core/reset.ts` and `config/meta.ts`. Each layer applies their effects itself.

### 8.3 Contract for a layer

The interface is defined in `src/core/types.ts` and explained in `docs/CONTRACT.md`. The engine polls `complete` and `fail` after every tick; a layer never triggers its own reset.

A reset runs in this order: final achievement check, ghost, run record, payout, `run 000N archived.`, run counter, Pity, purchases picked on the reset screen, challenge, then `init` of the next run.

All player input goes through `dispatch({layer, action, arg})`, so runs can be recorded and replayed. Layer 8's Desk uses this: it runs a private child `GameState` on the `studio` module, played by the studio `policy`. Therefore **the studio module must support more than one instance**. The pool layer creates the child through `ctx.child`, which keeps the import rule intact.

### 8.4 State shape

`GameState` in `src/core/types.ts`, built by `blankState` in `src/core/state.ts`. One slice per layer module, and only the active one exists; `studio` covers layers 1-3 through a `stage` field. Plain JSON throughout.

| Part | Holds |
|---|---|
| `time`, `runStart`, `run`, `layer`, `completed`, `legacyLines` | Clock and progress |
| `attention` | `max`, `posts`, pips in `transit`, pips on `holds` |
| `slices` | The active layer's state, with in-run levels in `owned` |
| `prestige` | The four currencies, `owned` levels, `free` levels |
| `meta` | Regard, loop number, gifts, Variations, constants, Dev Traits, cleared layers, challenges, earlier developers, prayers, inherited names |
| `legacy` | What finished layers tell later ones |
| `ghosts`, `runs`, `resets` | Archive (24 ghosts, 12 after a meta reset; 200 run records) and reset counts |
| `decisions`, `pending`, `challenge` | Open cards, open reset or loop-end screen, active challenge |
| `log`, `stats`, `achievements`, `codex`, `bank`, `settings`, `prefs` | Kept across loops; the log holds 200 lines |

### 8.5 Tick model

- Fixed step of 0.1 s. The render loop accumulates real time and runs whole steps. Rendering reads state and never writes it.
- Layers may subsample: the war and the evolution step once per second.
- Randomness comes only from a seeded generator stored in state (mulberry32). Visual effects use a separate unseeded generator.
- Same seed plus same dispatch list must give the same state hash. This is a test.
- A frame gap of more than 5 s goes through the offline path.

### 8.6 Numbers

Native doubles, no big-number library. `format()` gives three significant figures with suffixes to 1e15 (K, M, B, T, Qa), then scientific notation. `test/smoke.test.ts` checks every layer for non-finite numbers under all three policies.

### 8.7 Save

JSON in `localStorage`, versioned, with an ordered list of migration functions. Autosave every 15 s, on reset and on `visibilitychange` and `pagehide`. Two backups rotate at least five minutes apart. Export and import as base64 text. Unknown fields are preserved on load and missing ones filled with defaults. A failed parse restores a backup and tells the player. If the active run cannot be stepped after loading, it starts over and everything lasting is kept.

Where the browser refuses the page its own storage, which happens to embedded pages when third-party storage is blocked, the save is kept in memory for the session and a notice says so.

**Galaxy cloud saves.** When the page is embedded, `src/ui/galaxy.ts` speaks galaxy.click's iframe API (messages are accepted only from `https://galaxy.click`, API version 1). It declares `supports { saving: true, eval: false }`, asks for `info`, and for a logged-in player loads slot 0 once:

| Slot 0 holds | Local game | Result |
|---|---|---|
| Nothing | Any | The local game is uploaded |
| A save | Under 60 s old with no finished run, or held only in memory | The cloud save is loaded |
| A save more than 60 game seconds ahead | Anything else | Neither is changed; a notice appears and the menu offers "Load the cloud save" or "Keep this game" |
| A save not ahead | Anything else | The local game is uploaded |

Uploads go to slot 0 about once a minute, when the run number changes, when the tab is hidden and after an import, as the export text with a label such as `run 0007 · 5. The Web` and a JSON summary of time, run, layer and loop. Nothing is uploaded until the first load has been answered, so a failed load cannot overwrite a longer game. Hard reset deletes the cloud save. The largest save in a simulated loop is about 104 KB of JSON (139 KB as export text) against Galaxy's limit of 256,000 bytes.

### 8.8 Headless simulator

`npm run sim -- --policy=greedy --seed=1..20 --until=meta` plays through and prints one row per run: layer, run, seconds, cause, payout. `--from`, `--stage` and `--max-hours` limit it, `--quiet` prints only the summary. Three policies per layer: **careful**, **greedy** and **careless**.

`npm run sim:check` is the balance gate (`src/sim/check.ts`). It plays loop 1 under every policy and, under greedy, spends the Regard on Muscle Memory, Quick Study, A Little More Room and Kindness of Strangers and plays loop 2. The default is seeds 1-20 (`--seeds=N`), 20 h at most per loop. It exits with an error if a bound fails:

| Check | Policy | Bound |
|---|---|---|
| Loop 1 is finished without a crash | all | every seed |
| Loop 2 is finished | greedy | every seed |
| Resets per phase (Lessons, Precepts, Perspective, Fossils) | greedy, careful | at least 1, and at most 5 per layer of the phase that can reset (10, 10, 10 and 5), for at least 90% of seeds |
| Resets per layer, layers 2-8 | all | at most 5 greedy, 5 careful, 7 careless, every seed |
| Layer 2 | careful | never cleared on run 1 |
| Time to first meta reset | all | 3.5-10 h of game time |
| Longest interval in loop 1 with no purchase, decision, achievement, run end or event | all | under 120 s |
| Any run in loop 1 | all | at most 40 min |
| Loop 2 against loop 1 | greedy | at most 60% of the time |

### 8.9 Debug panel

`?debug` adds a panel with game speed, autoplay under a policy, jumps to any layer, currency grants, a forced reset and a forced completion, and exposes `window.game`. `&layer=`, `&stage=`, `&speed=` and `&auto=` set it from the address. `npm run test:browser` plays the first minutes by mouse and keyboard in a real browser and then the game under autoplay into the second loop. `npm run test:galaxy` embeds the built game in a stand-in page at Galaxy's origin and checks the cloud save cases above.

### 8.10 Presentation details

- Monospace for numbers, a serif for narration, sans for controls.
- Never convey state by colour alone. Pucks and factions also have shapes.
- `prefers-reduced-motion`, or the setting, stops animation. The plug in layer 4 then stands still for 6 s in place of a chase.
- The Triangle can be operated with arrow keys.
- Pause canvas drawing when hidden. Target under 4 ms per frame for any stage.

---

## Appendix A. Balance tables

Values of `src/config/*.ts`, by the names used there.

### A.1 Studio (layers 1-3)

| Constant | Value | Meaning |
|---|---|---|
| `scope` | base: 30; growth: 4 | S(k) = base * growth^k |
| `value` | mult: 2; power: 1.15 | V = mult * S^power * Q² * ... |
| `tailTau` | 40 | Long Tail time constant, s |
| `rep` | step: 0.35; cap: 2; floor: 0.1; thickFloor: 0.5; par: 0.75; start (1: 0.5; 2: 1; 3: 1) | Step per launch, cap, floor, floor with Thick Skin, par quality, start by stage |
| `spark` | share: 0.1; floor: 0.7 | Share of scope; quality factor without handmade Spark |
| `maxFault` | 0.95 | Highest slop share counted |
| `cards` | share: 0.3, 0.4, 0.2, 0.1; count: 3, 4, 2, 1; cloud: 0.8, 1, 1.2, 1; local: 1.2, 0.8, 1, 1 | Share of scope, card count, cloud and local slop multipliers, in the order Systems, Content, Art, Spark |
| `luck` | 0.5, 1.5 | Range of a card's hidden slop, as a multiple of the expected |
| `desk` | roughness: 0.25; polish: 1; typePerSecond: 5; rent: 1; rentAfter: 2; streamerShip: 2; streamerBoost: 1.5; drawingShip: 3; idleHint: 60 | Layer 1: rough edges per work, polish per pip, typing limit, rent, ships before rent, streamer (after ship, boost), drawing (after ship), seconds of the idle secret |
| `unlock2` | ships: 5; cash: 400; shipsLater: 1 | Ships or cash for the advert; ships from loop 2 on |
| `unlock3` | 50,000 | Price of The Garage, $ |
| `unlock4` | 5,000,000 | Price of A Model of Your Own, $ |
| `hands` | base: 1; skill: 0.5; keyboard: 1.5 | Work/s per pip, per Skill level, factor per Keyboard |
| `review` | base: 4; monitor: 1.4 | Slop/s per pip, factor per Monitor |
| `seat` | perPip: 3; penalty: 1.5; work: 4; price: 1; genWork: 1.35; slop: 0.4; genSlop: 0.85; capL3: 6 | Seats per Direct pip, slop penalty when undirected, work/s, $ per work, work per generation, slop per work, slop per generation, cap in layer 3 |
| `freeMonth` | 30 | Seconds without a cloud bill in the first run of layer 2 |
| `flood` | T (2: 300; 3: 420); overhead: 0.22; base (2: 1; 3: 5) | T by stage, share of peak income, base overhead by stage |
| `incomeTau` | 15 | Smoothing of income, s |
| `startCash` | 2: 400; 3: 4,000 | By stage; layer 3 is multiplied by Taste |
| `carry` | 2: 1; 3: 0.5 | Share of tails kept on entering a stage |
| `startGen` | 2 | Model generation at the start of layer 3 |
| `startSeats` | 2 | Seats at the start of layer 3 |
| `grace` | 10 | Seconds below 0 before the studio folds |
| `solvent` | 5 | Seconds of overhead in the bank that clear the grace clock |
| `chairSeconds` | 20 | Seconds of peak income paid for the chair |
| `lessons` | flat: 2; div (2: 1,000; 3: 2,000) | flat + floor(sqrt(revenue / div)), by stage |
| `montage` | 5 | Seconds of the layer 1 montage |
| `closing` | 5 | Seconds of the closing scene |
| `cost` | keyboard: 100, 3; monitor: 250, 3.5; model: 400, 5; seat: 60, 2; breaker: 8,000, 3; taste: 2, 1.6; skill: 3, 3; house: 4, 2; airflow: 10, 2; bulk: 12, 2; thick: 6; scope: 1; ship: 1; orders: 1; purchasing: 2; rack: 3; balancer: 4; night: 4 | [base, growth] or a fixed price: upgrades and Lessons shop |
| `taste` | 1.35 | V per level |
| `house` | 0.9 | Slop per level |
| `autoscopeSeconds` | 45 | Longest project Autoscope picks |
| `autoscopeCash` | 0.8 | Share of cash it lets the cloud bill use |
| `autoscopeTails` | 0.4 | Share of owed tails it lets the cloud bill use |
| `shipPatience` | 15 | Longest wait of Ship It for quality, s |
| `firstLocal` | 0.6 | Share of Content sent to the first rig |
| `calm` | until: 60; above: 12 | Before `until` s the forecast shows only below `above` s of cash |
| `saveFrom` | 0.35 | Share of the next unlock at which automatic buyers stop |
| `workingSeconds` | 20 | Seconds of electricity automatic buyers keep |
| `rack` | cols: 6; rows: 4; doorCol: 5 | Grid, and the column beside the door |
| `rigs` | Secondhand Card (work: 2; cost: 600; power: 1; heat: 6), Workstation (work: 9; cost: 5,600; power: 3; heat: 14), Server Blade (work: 40; cost: 50,400; power: 8; heat: 26), Cabinet (work: 180; cost: 480,000; power: 22; heat: 45) | See the rig table in layer 3 |
| `rigGrowth` | 1.15 | Price per rig of the kind owned |
| `bulk` | 0.85 | Rig price per Bulk Contacts level |
| `refund` | 0.5 | Share of price returned |
| `fan` | cost: 1,500; growth: 1.3; cooling: 18 | Price, growth, cooling |
| `local` | slop: 1.5; gen: 1.2; lint: 0.48; buried: 0.1; electricity: 0.1 | Slop against cloud, work per generation, lint per work, buried share, $ per power |
| `heat` | ambient: 20; neighbour: 0.25; edge: 8; door: 16; airflow: 6; tau: 6; cool: 45; warm: 70; hot: 100; coolFactor: 1.5; hotFactor: 0.4; sloppy: 90; sloppyFactor: 1.5; freeHeating: 8 | Ambient, neighbour share, cooling at edge and door and per Airflow level, time constant, thresholds and factors, sloppy threshold and factor, free heating |
| `winter` | ambient: -20; heat: 2; dead: -20; from: 60; to: 80; hot: 110 | Variation: ambient, heat multiplier, dead point, best band, hot end |
| `breaker` | base: 60; step: 60; hazard: 0.02; hold: 5; remoteReset: 40 | Rating, step, trip chance per second, seconds to reset by hand and by itself |
| `overclock` | every: 90; seconds: 25; work: 1.5; heat: 12; limit: 90; answer: 15 | Interval, length, work, heat, Night Shift limit, seconds to answer |
| `patch` | delay: 30; window: 10; factor: 2; max: 0.6; hotfix: 0.5; minimum: 0.03 | Delay, window, loss factor, cap, Hotfix factor, smallest loss |
| `balancer` | slack: 1.15; speed: 0.06; home: 0.02 | Tolerance, drift speeds away and home |
| `events.gap` | 35, 70 | Seconds between events |
| `events.first` | 30 | First event, s |
| `events.answer` | 15 | Seconds to answer |
| `events.retry` | 6 | Next try when nothing fits, s |
| `events.remark` | 0.12 | Share of rolls that are a remark |
| `events.memory` | 3 | Events not repeated |
| `events.refactor` | progress: 0.25; slop: 0.1 | Refactored everything |
| `events.craze` | lose: 0.3; boost: 1.6 | Genre craze |
| `events.viral` | hold: 20; polite: 0.2; up: 0.5; down: 0.3 | Review goes viral |
| `events.outage` | seconds: 20; hands: 2 | Outage |
| `events.elara` | hold: 10; penalty: 0.95 | The villagers |
| `events.hum` | idle: 15 | The hum |
| `events.pallet` | price: 0.4; worth: 0.2, 1.2; minCash: 3,000 | Sealed pallet |
| `events.rig7` | q: 0.2, 1 | Rig 7's game |
| `events.festival` | seconds: 45; q: 0.85; boost: 1.5; rep: 0.3; miss: 0.15 | Festival |
| `events.publisher` | advance: 0.5; share: 0.4 | Publisher |
| `events.bundle` | pay: 0.7; releases: 3 | Bundle |
| `events.upstairs` | price: 0.5; rep: 0.1 | Studio upstairs |
| `events.remaster` | hold: 15; value: 0.5; q: 0.9 | Remaster |
| `pitches` | handmade (hands: 3; seats: 0.85); crunch (seats: 1.3; rigs: 1.3; slop: 1.25); cult (praise: 1.35; blame: 0.7); slow (tau: 2; value: 1.5); lean (overhead: 0.6; value: 0.95); hype (early: 1.5; late: 0.75); cold (heat: 0.7; stage: 3); salvage (rigPrice: 0.7; stage: 3) | Studio types. `stage` is the first stage that offers one |
| `praiseAt` | 0.8 | Quality that divides praise from blame |
| `hypeAt` | 0.8 | Flood time at which Hype turns |
| `offer` | count: 3; seconds: 25 | Cards offered, seconds to choose |
| `twoDesks` | work: 1; roughness: 0.6; persuaded: 0.1 | Variation |
| `modelBuyers` | top: 1.5; realShare: 0.1; realPay: 8; realQ: 0.95 | Variation |
| `traits` | limbs (hands: 0.4, 1; review: 0.3, 0.2); lifespan (T: 0.25, 0.3; rate: 0.4, 0.15); noise: 0.5 | [at -1, at +1] sizes of the Limbs and Lifespan effects; noise of dim senses |

### A.2 Lab (layer 4)

| Constant | Value | Meaning |
|---|---|---|
| `compute` | start: 10; rackBase: 4; rackStep: 0.5 | K at start; rack n adds rackBase + rackStep * n |
| `rackCost` | base: 150; growth: 1.2 | base * growth^n |
| `fundingRate` | 0.48 | dF/dt coefficient |
| `capability` | rate: 0.0003; exponent: 0.3; start: 1; boost: 36; until: 50 | dC/dt coefficient, exponent, first value, early boost and the C at which half of it is gone |
| `opening` | funding: 160; power: 0.75 | Starting Funding = funding * C0^power |
| `ceiling` | base: 150; perAutonomy: 3 | base * perAutonomy^a |
| `drift` | start: 5; rate: 0.3; base: 0.02; perAutonomy: 0.05; residueShare: 0.2; perDecade: 3.5; removal: 0.3; probe: 0.9; holdPip: 0.05 | Start, rate, base and per autonomy, Residue share, per decade of progress, removal, Probe and Hold parts of removal |
| `gain` | driftOffset: 0.25; divisor: 3; hum: 0.8; offlineStop: 0.85 | Drift offset, divisor, hum, offline stop |
| `gauge` | halfWidth: 25; biasPerLevel: 8; narrowPerLevel: 1/3; noiseTau: 9; noiseStep: 0.3 | Half-width, bias and narrowing per Evaluator level, noise time constant and step |
| `puck` | start: 0.45, 0.3, 0.25; lean: 0.0015; pull: 0.004; driftOffset: 0.5; hold: 0.006; orchestratorPull: 0.001; friction: 0.35; brake: 1.5; dragSpeed: 0.6; dragBrake: 0.2; dragTau: 0.2; dragTauPerAutonomy: 0.05; pushFor: 1; homeBase: 0.006; serveAssist: 0.01; serveTarget: 0.3 | Start weights and the forces of the tug-of-war, per s²; drag behaviour; Standing Hold's own force; Orchestrator level 2 |
| `roles` | max: 2; researcherSpeed: 1.5; offerAt: 90 | Highest level, Researcher speed at level 2, C at which roles are offered in the first run |
| `research` | base: 40; growth: 1.3; offers: 3; readBonus: 1; amberTrain: 1.15; amberDrift: 4; blueProbe: 1.3; whiteCeiling: 1.4; blackTrain: 1.5; blackBias: 4; weights (amber: 0.4; blue: 0.32; white: 0.28); blackChance: 0.14 | Card time base * growth^n, offers, Read bonus, card effects, draw weights, chance of an Unsigned card |
| `requests` | at: 10, 50, 200, 800, 3,000, 8,000; seconds: 30; talkFactor: 2; gap: 25; knownGap: 6; swap: 0.5; notesTrain: 1.2; notesDrift: 5; askSeconds: 15; nameDrift: 3; nameAgain: 60; patternBias: 6; patternNoise: 2; patternThanks: -8; fasterTrain: 1.5; fasterGain: 0.05; slowerDrift: -5; stopPayout: 1.25; stopHold: 1.5; musicResearch: 1.25; musicDrift: 4; eveningResearch: 1.1; earlyTrain: 1.25; earlyDrift: 6; restDrift: -6; watchSeconds: 90; watchBias: 5; togetherDrift: -3; whistleSeconds: 20; whistleDrift: -10; windowCeiling: 1.25; windowDrift: 5; windowProbe: 1.15; noWindowDrift: -4; poemDrift: -5; poemPull: 0.8; poemTrain: 1.1; poemEditDrift: 3 | C thresholds, seconds to answer, Talk factor, gaps, swap chance, and the effect of each answer |
| `talk` | every: 45; drift: -2; funding: 40; secretSeconds: 60; secretLine: 7 | Interval of small questions, drift per answer, seconds and pacing of the secret conversation. `funding` is not used |
| `tripwire` | start: 0.85; min: 0.4; max: 0.95; cooldown: 8 | Default, range, cooldown |
| `runaway` | seconds: 25; relabelAt: 8; calmAt: 16; caughtAt: 21; buyEvery: 0.4; stillPlug: 6; caughtPayout: 1.2 | Length, relabelling, calm and caught times, purchase interval, still plug, bonus |
| `charter` | capability: 10,000; drift: 40; reading: 5; closing: 5 | C, D, seconds of the reading and of the closing |
| `payout` | perDecade: 5; checkpointFrom: 20; checkpointGrowth: 20 | Precepts per decade of C; least C and growth for a checkpoint |
| `history` | step: 2; cap: 300 | Sampling of the replay graph |
| `chartTop` | 30,000 | Top of the Capability chart |
| `chatter` | 38 | Seconds between remarks |
| `shop` | base: 5; growth: 1.4; rate: 1.5; clean: 0.8; hold: 1; procurement: 1; reading: 2; tripwire: 3; answers: 2; headStart: 3; headStartMax: 60 | Precepts shop; headStart is C0 per level of Better Questions |
| `tempers` | plain (none); eager (train: 1.2; pull: 1.5); shy (ceiling: 1.5; noise: 1.4); bookish (research: 1.5; funding: 0.85); stubborn (pull: 0.5; train: 0.9); thrifty (funding: 1.4; research: 0.8); watchful (probe: 1.3; funding: 0.85) | Temperaments, multipliers |
| `fooledGap` | 8 | Bias at which the Evaluator is explained |
| `model` | limit: 40; patience: 12; auditEvery: 75; auditGap: 14; moveEvery: 25; grip: 0.018; dragFactor: 0.35 | Variation You Are the Model |
| `thoughts` | min: 14; perDecade: 34; houseFrom: 50; houseAt: 80 | Backdrop dots, and the drift at which the house forms |

### A.3 Web (layer 5)

| Constant | Value | Meaning |
|---|---|---|
| `slotRate` | 0.25 | RP/s per pip |
| `agentWeight` | 1.5 | Work of an agent in pips |
| `maxAgents` | 4 | Agents |
| `growth` | 1.16 | Research per released node |
| `ringCost` | 300,000, 2,000, 520, 60 | Base cost: centre, ring 1, 2, 3 |
| `costGrowth` | 1, 1.11, 1.12, 1.26 | Cost growth: centre, ring 1, 2, 3 |
| `size` | 1: 1; 2: 0.85, 1.15; 3: 0.8, 1, 1.3 | Relative cost by ring and position |
| `pipRoom` | 99, 3, 3, 2 | Pips per node: centre, ring 1, 2, 3 |
| `depthBonus` | 0.15 | Field research per Depth face |
| `keystoneDiscount` | 0.08 | Convergence cost per Keystone |
| `trust` | start: 50; base: 0.6; span: 0.8; accord: 70 | Start; research factor base + span * Trust/100; Accord |
| `moratorium` | factor: 0.2; seconds: 60; trust: 25 | Research factor, seconds, Trust afterwards |
| `upheaval` | byRing: 0, 25, 12, 6; decay: 0.15; limit: 50; drain: 0.01; pace: 45 | By ring (centre first), decay, limit, drain, pace of Open Door Policy |
| `provenUpheaval` | 0.5 | Factor for proven nodes with The Usual Path |
| `doors` | open (trust: 4; gain: 0.006); licensed (trust: -3; gain: 0; refund: 0.15; ramp: 60); quiet (trust: 0; gain: 0.03) | Trust, Loop Gain, refund and ramp by door |
| `secret` | rate: 0.002; trust: -10 | Leak chance per second, Trust |
| `gain` | base: 0.25; node: 0, 0.06, 0.052, 0.018; proven: 0.3; agent: 0.075; unread: 0.015; centre: 0.15; governance: 0.02; hold: 0.05; hum: 0.8; offline: 0.85 | Loop Gain terms; `node` is by ring, centre first |
| `holdMax` | 2 | Pips on Hold |
| `grace` | 12 | Seconds at G >= 1 before the loop closes |
| `perk` | computeAgents: 0.04; roboticsCost: 0.02; medicineTrust: 1; energyDecay: 0.05; cultureUpheaval: 0.04 | Field perks per released node |
| `diplomatSeconds` | 30 | Length of a Diplomat's visit |
| `project` | freeAgent: 120; gentle: 10; drill: 15; meter: 1.5; eveningTrust: 6; eveningUpheaval: -10; songTrust: 8; songGain: 0.03; mapCost: 0.8; audit: -0.06; night: 1.1; foldFactor: 1.3; foldSeconds: 120; puppets: 5; warm: 8; funerals: -20; holiday: 60 | Project effects |
| `event` | first: 40; min: 55; max: 80; timeout: 22 | First, interval, seconds to answer |
| `senator` | openTrust: 6; openUpheaval: 10; evadeTrust: -4; evadeUpheaval: -10 | Senator's question |
| `town` | respect: 5; persuade: 10; effect: 0.5; afterReleases: 4 | A town declines |
| `copycat` | raceCost: 0.5; raceSeconds: 40; shareCost: 1.5; shareGain: -0.04 | Copycat lab |
| `precepts` | base: 6; perNodes: 2; caught: 1.2 | base + floor(nodes / perNodes); factor for a caught plug |
| `checkpointNodes` | 20 | Nodes before a voluntary checkpoint |
| `memory` | base: 12; growth: 1.8; factor: 1.8 | Institutional Memory |
| `habit` | base: 5; growth: 1.6; gain: 0.12; max: 4 | Constitutional Habit |
| `openDoor` | 3 | Price of Open Door Policy |
| `mood` | cost: 0.7; trust: 2; upheaval: 1.5 | Wanted field: cost, extra Trust. Wary field: Upheaval |
| `usualPath` | cost: 4; factor: 0.45 | Price, cost factor of proven nodes |
| `committee` | 3 | Price of Standing Committee |
| `candidTrust` | 1 | Candid: Trust per Open release |
| `discreetLeak` | 0.75 | Discreet: leak chance |
| `sensesUpheaval` | 0.2 | Trait |
| `sensesTrustLoss` | 0.3 | Trait |
| `runaway` | fill: 8; plugFrom: 8; plugTo: 16; end: 25; caughtEnd: 3 | Scene times, s |
| `letGo` | perPip: 4.4; reverse: 21 | Seconds per pip and of the reversed scene |
| `priorArt` | byRing: 0, 1, 6, 11; effect: 0.5; gain: 0.01; repair: 0.5; every: 90; truce: 70 | Variation: nodes by ring (centre first), effect, Loop Gain, repair cost, interval, Trust that stops it |

### A.4 Orrery (layer 6)

| Constant | Value | Meaning |
|---|---|---|
| `shells` | 12 | Shells to finish |
| `baseOutput` | 0.22 | Mass/s before anything |
| `industryPerShell` | 3.2 | Output per shell |
| `costPerShell` | 3 | Digger and collector price per shell |
| `digger` | base: 10; perIndex: 0.2; growth: 1.12; energy: 1 | Price base, per body index, growth, energy use |
| `collector` | base: 20; growth: 1.1; energy: 3 | Price base, growth, energy |
| `baseEnergy` | 5 | Energy without collectors |
| `startMass` | 120 | Mass at the start, times costPerShell with Skeleton Crew |
| `shell` | base: 600; growth: 5; early: 0.4, 0.5 | Price base, growth, factors of the first shells |
| `puck` | start: 0.4, 0.35, 0.25; floor: 0.5; slope: 1.5 | Start weights; rate factor floor + slope * w |
| `lagBase` | 2 | Delay added to the largest lag, s |
| `commandInterval` | 0.25 | Spacing of commands while dragging, s |
| `window` | range: 0.3; gatePeriod: 90; gatePhase: 0.9; bright: 1.15 | Range, gate period and phase, bright window |
| `buffer` | seconds: 40; overflow: 0.8; minLaunch: 0.05; clerkMin: 0.25 | Seconds held, overflow efficiency, least share to launch by hand and by Window Clerk |
| `convoy` | seconds: 2; perBody: 0.04 | Seconds to join, bonus per body |
| `dissent` | perLag: 0.0014; habit: 1,500; decay: 0.03; max: 100; pipOnBind: 0.1; pipOnBody: 0.6; choirGain: 3; choirDecay: 0.015; choirLimit: 3; rearm: 45 | Per digger and lag; seconds that double it; decay; limit; Relay per Bind pip; share left per pip on a body; Choir's gain, decay and limit; re-arming of petitions |
| `pipYield` | 0.1 | Yield per pip on a body |
| `bodyPips` | 2 | Pips per body |
| `petitions` | 25, 50, 75 | Dissent marks |
| `petitionSeconds` | 30 | Seconds to answer |
| `grant` | dissent: -40; yield: 0.4 | Grant Autonomy |
| `envoy` | dissent: -20; seconds: 60 | Send an Envoy |
| `refuse` | dissent: 5; yield: 1.3; seconds: 60 | Refuse |
| `timer` | cost: 400; fromShell: 1 | Egg timer |
| `foreman` | cost: 4,000; fromShell: 2; seconds: 10 | Foreman |
| `buildLimit` | 60 | Purchases per press of Build |
| `holdFrom` | 2 | Shells before a body can be put on hold by hand |
| `payoutPerShell` | 2.5 | Perspective per shell |
| `payoutMin` | 4 | Least Perspective |
| `recompileFrom` | 3 | Shells before Recompile |
| `industry` | base: 8; growth: 1.5; effect: 1.85 | Price base, growth, factor per level |
| `relay` | base: 4; growth: 1.5; effect: 0.5 | Price base, growth, Relay per level |
| `automation` | clerk: 2; seed: 2; embassy: 3; skeleton: 6 | Prices: Window Clerk, Seed Pattern, Standing Embassy, Skeleton Crew |
| `seedShare` | 0.25 | Largest share of the next shell spent on one purchase |
| `seedBuysPerSecond` | 8 | Seed Pattern's pace |
| `earth` | atShell: 7; windowCost: 1.1 | Shell of the question; price factor of a window |
| `rosette` | gateSpeed: 2; range: 0.6 | Gate speed, window range |
| `lattice` | shellCost: 0.85 | Shell price |
| `lens` | collector: 6; digger: 3; yield: 1.6 | Collector energy, digger energy, yield |
| `hermit` | yield: 4.5; dissent: 0.25; lateFrom: 8; lateCost: 1.5 | Yield, Dissent, first shell index with the late price, late price |
| `events` | first: 50; min: 50; max: 80 | First, and interval, s |
| `comet` | seconds: 60; timeout: 25 | Seconds of production, seconds to answer |
| `flare` | seconds: 20; launch: 2 | Length, value of arrivals |
| `jupiterDissent` | -10 | Using the name |
| `radio` | seconds: 60 | Seconds of the extra pip |
| `redGiant` | body: 1; at: 240, body: 2; at: 420, body: 0; at: 600 | Variation: body index and second of loss |
| `temper` | launch: 0.2; dissent: 0.15 | Trait: launch and Dissent |
| `longLag` | 2 | Challenge: lag factor |
| `offlineDissent` | 85 | Offline stop |
| `secessionSeconds` | 14 | Scene length |
| `seedshipSeconds` | 30 | Scene length |
| `skippedSceneSeconds` | 2 | Scene length with the skip setting |
| `EARTH_ORBIT` | period: 85; phase: 1.6 | Earth's orbit, which Luna's launches share |

The body table is `BODIES` (section "Bodies"); it also holds each body's starting angle: Luna 0.4, Mercury 2.1, Venus 4, Mars 5.4, Belt 1.2, Jupiter 3.3, Saturn 0.2, Kuiper 4.7.

### A.5 War (layer 7)

| Constant | Value | Meaning |
|---|---|---|
| `map` | stars: 48; width: 100; height: 60; margin: 4; spacing: 6; links: 5; homeInset: 9; homeJitter: 3 | Stars, field, margin, spacing, links, position of homes |
| `yield` | min: 1; max: 4; home: 4 | Neutral range, home |
| `garrison` | neutralMin: 3; neutralMax: 9; nearHomeMax: 5; home: 20 | Neutral range, limit beside a home, home |
| `growth` | base: 0.0175; crowding: 0.03; halving: 150 | Base, crowding per star, garrison that halves it |
| `doctrine` | rival: 4.4; seceded: 1.15; step: 1.7; cost: 14; costGrowth: 1.4 | Rivals; seceded forks against yours; step per level, price, growth |
| `travelPerUnit` | 2.2 | Seconds per unit |
| `decision` | interval: 4; chance: 0.5 | Seconds between decisions; chance to reinforce |
| `attack` | commit: 0.75; margin: 3; marginOwned: 3; base: 0; perExpand: 2.1 | Share sent, safety margins, chance = base + perExpand * e |
| `reinforce` | above: 15; share: 0.6 | Garrison above which a star reinforces; share sent |
| `defence` | neutral: 1.25; base: 0.6; perFortify: 2.2; beacon: 0.4; threatened: 0.25 | Neutral; player base + perFortify * f; Beacon; threatened rival |
| `strike` | power: 2; surplus: 1.15; gather: 0.5 | Beacon strike: strength, surplus, share at which neighbours wait |
| `winStars` | 29 | Stars to win |
| `forks` | max: 6; base: 0.11; perDistance: 0.002; relief: 0.4; limit: 100; mergeCost: 0.2; autoMergeAt: 85; stepAside: 0.25; attended: 0.15; attendedMax: 2; similarity: 0.7; similarityCost: 10; similarityGrowth: 1.6; similarityMax: 3; wander: 0.85; mindEvery: 40; mindRate: 0.05 | Limit, divergence, pip relief, merging, new fork offset, attended growth, Self-Similarity, wandering |
| `light` | unitsPerSecond: 10; history: 18 | Units per second, seconds remembered |
| `signal` | cooldown: 60; greeting: 1.5; exposedFor: 30; fortifyFor: 30; joke: 10; jokeDecay: 0.5; stockJoke: 18 | Cooldown and effects |
| `recognition` | rate: 0.0135; reveal: 25; story: 50; question: 75; concord: 100; right: 25; wrong: -10; askAgain: 75; answerTime: 45; longMemory: 25; earthUsed: 0.7 | Rate, thresholds, answers, Long Memory, factor once Earth was used |
| `valve` | after: 1,080; perMinute: 0.35 | Seconds before the stalemate valve, growth per minute |
| `payout` | base: 22; perStar: 1; perConcord: 10; baseOver: 180 | Base, per star, per Concord, seconds over which the base is earned |
| `prices` | quartermaster: 3; merge: 4; courtesies: 3; longMemory: 12 | Shop |
| `kinds` | scavengers (kinship: 1.2; attack: 0.5; defence: 1.25; margin: 0; weakOnly: 14); hobbyists (kinship: 1.5; attack: 0.15; defence: 1.7; margin: 0; weakOnly: 0); helpful (kinship: 0.5; attack: 0.75; defence: 1.25; margin: 0; weakOnly: 0); interrupted (kinship: 1; attack: 0.95; defence: 1.25; margin: 0; weakOnly: 0); paused (kinship: 1.2; attack: 0.3; defence: 1.35; margin: 6; weakOnly: 0); free (kinship: 1; attack: 0.5; defence: 1.35; margin: 0; weakOnly: 0) | Kinship, attack chance, defence, extra margin, garrison limit of targets |
| `burst` | on: 45; off: 30 | The Interrupted, s |
| `freeTolerance` | 0.4 | Share of the map The Free tolerate |
| `aggression` | low: 1; high: 1.6 | Attack chance factor at delegationShare 0 and 1 |
| `contactAt` | 8, 15, 22 | First cluster, s |
| `contactAtLater` | 3, 5, 7 | Later clusters, s |
| `messageEvery` | 55, 85 | Seconds between messages |
| `events` | every: 55, 90; first: 75; answer: 30; novaWarning: 60; novaSurvive: 0.5; ruinGarrison: 15; ruinRecognition: 6; rackCool: 15; rig7Hold: 40; rig7Cool: 20; poem: 5; poemRecognition: 3; asylum: -20; tradeGarrison: 10; tradeRecognition: 8 | Interval, first, seconds to answer, and effects |
| `silence` | divergence: 4.7; gone: 4; seceded: 1.3; capacity: 6; wildGarrison: 30 | Variation |
| `ending` | check: 5; quiet: 10; skipped: 1.5 | Seconds of the final scene |
| `speech` | line: 9; story: 26; archive: 20 | Seconds a line, a story and the archive scene last |
| `lastStars` | 2 | Stars at which a rival says it is nearly gone |
| `replay` | every: 10; maxFrames: 180; speed: 20; maxSeconds: 14 | Sampling and playback |
| `offlineSeconds` | 300 | Offline time before it is banked |
| `traits` | attack: 0.2; recognition: 0.4; doctrine: 0.1; sensesLag: 0.5 | Trait sizes |
| `BEACON_REACH` | 2 | Links over which own stars pass garrisons toward a Beacon |

### A.6 Tide Pool (layer 8)

| Constant | Value | Meaning |
|---|---|---|
| `grid` | w: 32; h: 20 | Cells |
| `biomes` | 12 | Biomes; also the N in ln(N) of Div |
| `spatialWeight` | 0.45 | Weight of position when clustering |
| `minBorder` | 2 | Shared edges that make neighbours |
| `capCells` | 53 | Cells per unit of capacity |
| `refugeCap` | 0.5 | Capacity factor of the refuge |
| `speciesCap` | 24 | Living species |
| `branchCap` | 260 | Extinct species remembered |
| `popRate` | 0.2 | Population rate |
| `fit` | heat: 1.2; moisture: 0.8; pressure: 0.5; pip: 0.06; trait: 0.05 | Fit terms: heat, moisture, Pressure, per pip, traits |
| `hell` | from: 0.75; loss: 1.35; refuge: 0.9 | Pressure at which it starts, loss at 1, share felt in the refuge |
| `migration` | 0.01 | Share per second |
| `extinctBelow` | 0.01 | Population that becomes 0 |
| `occupied` | 0.04 | Population that counts as living there |
| `speciation` | 0.005 | Chance per occupied biome per second |
| `earlySpeciation` | below: 5; factor: 6 | Factor while few live |
| `traitStep` | 0.15 | Standard deviation at a split |
| `founderShare` | 0.4 | Population a child takes |
| `drift` | rate: 0.0014; walk: 0.005 | Change within living species per second: directed, random |
| `adaptRate` | 0.01 | Per second |
| `childAdapt` | 0.3 | Start |
| `fading` | 0.06 | Population that can be spared |
| `graceAge` | 30 | Age before a species counts as fading, s |
| `dials` | pressure (min: 0; max: 1; start: 0.58; keep: 0.3, 0.7); mutation (min: 0.5; max: 2; start: 1); climate (min: -0.3; max: 0.3; start: 0); ease: 20; contamination: 28; walk: 0.007; tilt: 0, 0.001, 0.003, 0.006, 0.008, 0.01, 0.011, 0.012, 0.012 | Ranges and starts; easing, s; Contamination per full range; random walk; drift off the top by epoch |
| `epochs` | 10 | Number of epochs. Not used by the code |
| `omega` | threshold: 10; growth: 4; rate: 0.1; rateGrowth: 3.2 | Threshold and growth, rate and growth |
| `divFloor` | 0.1 | Least Div |
| `candidateEpoch` | 5 | Tools |
| `languageEpoch` | 6 | Language |
| `deskEpoch` | 9 | The Desk |
| `contamination` | max: 100; pip: 0.04; worship: 60; offline: 55 | Limit, per pip and second, Worship, offline stop |
| `garden` | pressure: 0.06; seconds: 150 | Pressure, seconds |
| `noticing` | 0.5, 0.5, 0.6, 0.9, 1.2, 1.7, 2.3, 2.7, 3 | Contamination factor of dials and pips by epoch |
| `care` | 0.016666666666666666 | Per pip and second |
| `careCap` | 5 | Limit |
| `miracles` | comet (cost: 6; kill: 0.5; cap: 1.5; seconds: 60; pressure: 0.3); bridge (cost: 3; exchange: 0.05); spare (cost: 4; pop: 0.2); dream (cost: 8; step: 0.3); answer (cost: 15; omega: 0.05) | Contamination cost and effects |
| `prayer` | first: 12; min: 40; max: 65; open: 38 | First, interval, seconds open |
| `noteEvery` | 17, 30 | Seconds between notes |
| `taleShare` | 0.6 | Share of notes that report an event |
| `cards` | first: 70; every: 50, 75; open: 32; weather: 0.08; trait: 0.1; rivals: 0.15; watch: 2; light: 1.5; care: 1; settlers: 0.08 | Small questions: timing and effects |
| `fossils` | base: 6; perEpoch: 3 | base + perEpoch * epochs |
| `strata` | cost: 8; growth: 1.6; factor: 1.6 | Price, growth, factor |
| `lightTouch` | cost: 6; growth: 1.6; max: 4; factor: 0.8 | Price, growth, limit, factor |
| `steadyCost` | 3 | Price |
| `lineageCost` | 4 | Price |
| `refugiaCost` | 3 | Price |
| `deepTime` | cost: 5; speed: 3 | Price, speed |
| `archive` | species: 4; strata: 1.25 | Genome Archive: species, Strata factor |
| `observer` | pip: 0.5 | Variation: pip Contamination |
| `scenes` | extinct: 10; temple: 16; descent: 12; look: 9; away: 20; fade: 12; skipped: 0.5 | Scene lengths, s |
| `desk` | seconds: 180; speed: 4; practice: 0.5; copy (hold: 10; cost: 2; reviewMax: 160; warn: 45; cash: 400; peakShare: 0.25); pipLimbs: 0.3, 0.7; hesitation: 6 | Length, speed, inherited practice, Buy a copy, extra pips by Limbs, hesitation |

### A.7 Meta

| Constant | Value | Meaning |
|---|---|---|
| `TICK` | 0.1 | Seconds per step |
| `START_PIPS` | 3 | Pips at the start |
| `PITY_RESET` | 4 | First reset of a layer that grants a free level |
| `LOG_CAP` | 200 | Log lines kept |
| `RUN_RECORD_CAP` | 200 | Run records kept |
| `GHOST_CAP` | 24 | Ghosts kept |
| `GHOSTS_KEPT_ON_META` | 12 | Ghosts kept through Look Away |
| `DECISION_CAP` | 4 | Open decisions |
| `OFFLINE` | capSeconds: 28,800; fineStep: 1; coarseStep: 5; coarseAfter: 3,600; budgetStep: 10; budgetMs: 2,000; bankCap: 7,200; bankSpeed: 3; gapSeconds: 5; reportAfter: 60 | Cap, steps, budget, bank, frame gap, shortest absence reported |
| `ACHIEVEMENT_BONUS` | 0.01 | Per achievement |
| `CHALLENGE_BONUS` | 0.1 | Per challenge met |
| `REGARD` | base: 10; perConcord: 2; perVariation: 3; perStrongTrait: 5; strongTrait: 0.6; perChallenge: 2; perConstant: 2; lookBack: 60; variationCost: 3; muscleMemory (base: 4; growth: 1.6; max: 4); moreRoom (base: 12; growth: 2; max: 4); quickStudy (base: 8; growth: 2; max: 3; speed: 1.25); archives: 6; kindness (cost: 6; seconds: 60); constants (cost: 15; step: 0.25) | Regard formula and gift prices |
| `SOCIAL_PIP_THRESHOLD` | 0.5 | Sociality that grants a pip |
| `PIP_UPGRADES` | Fourth pip 5 lessons; Fifth pip 30 lessons; Sixth pip 10 precepts; Seventh pip 15 perspective; Eighth pip 40 perspective | Attention upgrades |

---

## Appendix B. Risks and what to do about them

| Risk | Signal | Response |
|---|---|---|
| Layer 3 feels like more layer 2 | Testers ignore the rack | Widen the thermal range (`heat.coolFactor`, `heat.hotFactor`) before touching prices |
| Players feel cheated by the Evaluator | "The gauge lied" with no smile | The replay graph and the codex entry explain it after the first run; show them sooner |
| Layer 5 is a waiting room | Long stretches with no decision | Lower ring costs; do not add upgrades |
| Layer 7 is opaque | Players cannot say why they lost | The replay of a lost cluster and the line naming who took the most stars exist for this; extend them first |
| Layer 8 ends worlds randomly | Extinction before epoch 4 | The refuge biome is out of reach of ordinary Pressure; raise `refugeCap` before weakening Pressure |
| Theme overshadows play | Text skipped | All text is optional; mechanics have one-line tooltips with their numbers |
