const L = '.layer-studio';
export const styles = `
${L} { overflow: hidden; }
${L} .st { position: relative; height: 100%; display: flex; flex-direction: column; gap: 0.6rem; padding: 0.2rem 1rem 0.4rem; min-height: 26rem; }
${L} .st-head { min-height: 4.9rem; }
${L} .st-current { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(8rem, 1fr) auto; gap: 0.35rem 1rem; align-items: center; }
${L} .st-title { display: flex; gap: 0.7rem; align-items: baseline; min-width: 0; white-space: nowrap; overflow: hidden; }
${L} .st-name { font-size: 1.25rem; overflow: hidden; text-overflow: ellipsis; }
${L} .st-current > .bar { grid-row: 2; height: 18px; }
${L} .st-q { grid-row: 1 / span 2; grid-column: 2; }
${L} .st-ship { grid-row: 1 / span 2; grid-column: 3; min-width: 11.5rem; padding: 0.7rem 1rem; }
${L} .st-ship:disabled { background: var(--raised); color: var(--dim); border-color: var(--line); }
${L} .st-status { margin: 0.35rem 0 0; min-height: 1.4em; font-size: 0.92rem; }
${L} .st[data-stage='1'] .st-status { font: 1.08rem/1.35 var(--serif); color: var(--text); }
${L} .st-flag { font-size: 0.8rem; color: var(--accent); border: 1px solid color-mix(in oklab, var(--accent) 50%, var(--line)); border-radius: 99px; padding: 0 0.6rem; }
${L} .st-creep { font-size: 0.8rem; padding: 0.05rem 0.6rem; }
${L} .st-q-track { position: relative; height: 10px; margin-top: 0.3rem; border-radius: 5px; background: var(--raised); overflow: hidden; }
${L} .st-q-band { position: absolute; inset-block: 0; background: repeating-linear-gradient(115deg, var(--accent) 0 4px, color-mix(in oklab, var(--accent) 45%, transparent) 4px 8px); }
${L} .st-q-tick { position: absolute; inset-block: 0; width: 2px; background: var(--text); }
${L} .st-picker { display: flex; align-items: center; gap: 0.7rem; flex-wrap: wrap; }
${L} .st-format { display: flex; flex-direction: column; align-items: flex-start; padding: 0.5rem 0.9rem; }

${L} .st-desk { display: flex; gap: 1rem; flex: 1 1 15rem; min-height: 9rem; }
${L} .st-editor { flex: 1; min-width: 0; background: var(--surface); border: 1px solid var(--line); border-radius: 7px; padding: 0.7rem 1rem; font: 13px/1.32 var(--mono); overflow: hidden; box-shadow: inset 0 0 40px rgb(0 0 0 / 0.25); }
${L} .st-line { white-space: pre; min-height: 1.32em; width: fit-content; }
${L} .st-line.rough { text-decoration: underline wavy var(--danger) 1px; text-underline-offset: 2px; }
${L} .st-line.cursor::after { content: '▌'; color: var(--accent); animation: st-blink 1.1s steps(2) infinite; }
@keyframes st-blink { 50% { opacity: 0; } }
${L} .st-type { display: grid; place-content: center; gap: 0.2rem; width: 9.5rem; background: var(--raised); box-shadow: 0 4px 0 var(--line); user-select: none; touch-action: none; }
${L} .st-type[aria-disabled] { color: var(--dim); }
${L} .st-type:active:not([aria-disabled]) { transform: translateY(3px); box-shadow: 0 1px 0 var(--line); }
${L} .st-type b { font-size: 1.3rem; } ${L} .st-type span { font-size: 0.82rem; }
${L} .st-dev { flex: none; display: flex; align-items: stretch; gap: 1rem; height: 9rem; border-bottom: 5px solid var(--raised); border-radius: 0 0 3px 3px; }
${L} .st[data-stage='2'] .st-dev { height: 5.4rem; order: 1; } ${L} .st[data-stage='2'] .st-tail { order: 2; }
${L} .st-figure { position: relative; flex: 0 0 15rem; }
${L} .st[data-stage='2'] .st-figure { flex-basis: 10rem; } ${L} .st[data-stage='2'] .st-dev-text { gap: 0.1rem; font-size: 0.84rem; }
${L} .st[data-stage='2'] .st-dev-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${L} .st-dev-text { flex: 1 1 24rem; min-width: 0; align-self: center; display: grid; gap: 0.2rem; font-size: 0.9rem; }
${L} .st-dev-name { display: flex; flex-wrap: wrap; gap: 0 0.6rem; align-items: baseline; font-size: 1.05rem; } ${L} .st-dev-name i { font-size: 0.85rem; }
${L} .st-dev-line { color: var(--dim); }
${L} .st-traits { display: flex; flex-wrap: wrap; gap: 0.3rem; } ${L} .st-traits:empty { display: none; }
${L} .st-trait { font-size: 0.74rem; padding: 0 0.5rem; border: 1px solid var(--line); border-radius: 99px; cursor: help; }
${L} .st-things { flex: 0 1 auto; align-self: flex-end; display: flex; justify-content: flex-end; gap: 1.1rem; padding: 0 0.6rem; }
${L} .st-thing { font-size: 1.75rem; line-height: 1.25; cursor: default; filter: saturate(0.75); transition: transform 0.2s; }
${L} .st-thing:hover { transform: translateY(-3px) rotate(-3deg); }
${L} .st-thing[data-new] { animation: st-land 0.6s cubic-bezier(0.3, 1.5, 0.5, 1); }
@keyframes st-land { from { transform: translateY(-2.5rem); opacity: 0; } }
@keyframes st-nudge { 50% { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in oklab, var(--accent) 45%, transparent); } }
${L} .st[data-hint='type'] .st-type, ${L} .st[data-hint='pick'] .st-format, ${L} .st[data-hint='ship'] .st-ship, ${L} .st[data-hint='seat'] .st-hire,
#game:has(${L} .st[data-hint='build']) [data-post='studio.build'], #game:has(${L} .st[data-hint='polish']) [data-post='studio.polish'],
#game:has(${L} .st[data-hint='direct']) [data-post='studio.direct'], #game:has(${L} .st[data-hint='hands']) [data-post='studio.hands'],
#game:has(${L} .st[data-hint='review']) [data-post='studio.review'] { animation: st-nudge 1.3s ease-in-out infinite; }
.reduced-motion ${L} .st[data-hint='type'] .st-type { border-color: var(--accent); }

${L} .st-board { position: relative; flex: 0 0 14rem; container-type: size; background: var(--surface); border: 1px solid var(--line); border-radius: 7px; overflow: hidden; }
${L} .st-hire { margin-top: 0.3rem; padding: 0.05rem 0.4rem; font-size: 0.72rem; white-space: nowrap; }

${L} .st[data-stage='3'] { display: grid; grid-template: auto minmax(9rem, 13rem) minmax(8rem, 1fr) / minmax(0, 1.12fr) minmax(0, 1fr); grid-template-areas: 'head head' 'rack board' 'rack tail'; column-gap: 0.9rem; }
${L} .st[data-stage='3'] .st-head { grid-area: head; } ${L} .st[data-stage='3'] .st-board { grid-area: board; } ${L} .st[data-stage='3'] .st-tail { grid-area: tail; }
${L} .st[data-stage='3'] .st-card-name { display: none; }
${L} .st[data-stage='3'] .st-card { justify-content: space-between; padding: 0 0.3rem; }
${L} .st[data-stage='3'] .st-col { font-size: 0.68rem; }
${L} .st[data-stage='3'] .st-lane { padding: 0.15rem 0.3rem; font-size: 0.72rem; }
${L} .st[data-stage='3'] .st-lane-head { white-space: nowrap; }
${L} .st[data-stage='3'] .st-seat { width: 9px; height: 11px; }
${L} .st[data-stage='3'] .st-seats { flex-wrap: nowrap; width: 11cqw; gap: 1px; }
${L} .st[data-stage='3'] .st-hire { font-size: 0.64rem; padding: 0 0.2rem; margin-top: 0.1rem; }
${L} .st-col { position: absolute; top: 0.15rem; font-size: 0.75rem; color: var(--dim); }
${L} .st-lanes { position: absolute; left: 25cqw; width: 45cqw; inset-block: 0; display: flex; flex-direction: column; border-inline: 1px solid var(--line); }
${L} .st-lane { flex: 1; min-height: 0; padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--line); font-size: 0.8rem; }
${L} .st-lane:last-child { border-bottom: 0; }
${L} .st-lane-head { display: flex; flex-direction: column; width: 11cqw; line-height: 1.25; }
${L} .st-seats { display: flex; flex-wrap: wrap; gap: 3px; width: 11.5cqw; margin-top: 0.25rem; }
${L} .st-seat { width: 24px; height: 17px; border: 1px solid var(--line); border-radius: 3px; background-color: var(--bg);
  background-image: repeating-linear-gradient(var(--c3) 0 1px, transparent 1px 4px); background-size: 14px 12px; background-position: 4px 0;
  animation: st-scroll var(--pace, 1.2s) steps(6) infinite; }
${L} .st-seat:nth-child(2n) { animation-delay: -0.35s; }
${L} .st-seat:nth-child(3n) { animation-delay: -0.7s; }
${L} .st-lane[data-state='wild'] .st-seat { background-image: repeating-linear-gradient(var(--danger) 0 1px, transparent 1px 3px); }
${L} .st-lane[data-state='off'] .st-seat { animation: none; background-image: none; opacity: 0.6; }
@keyframes st-scroll { to { background-position: 4px -12px; } }

${L} .st-card { position: absolute; left: 0; top: 0; width: 11cqw; height: 16.6cqh; padding: 0 0.4rem; display: flex; align-items: flex-start; line-height: 1.35rem; gap: 0.22rem;
  background: var(--raised); border-radius: 4px; font-size: 0.74rem; overflow: hidden; border-left: 3px solid var(--type);
  transform: translate(calc(var(--x, 0) * 1cqw), calc(var(--y, 0) * 1cqh)); transition: transform 0.55s cubic-bezier(0.3, 0.9, 0.35, 1); }
${L} .st-board.fresh .st-card { transition: none; transform: translate(-15cqw, calc(var(--y, 0) * 1cqh)); }
${L} .st-card[data-type='0'] { --type: var(--c2); } ${L} .st-card[data-type='1'] { --type: var(--c3); }
${L} .st-card[data-type='2'] { --type: var(--c4); } ${L} .st-card[data-type='3'] { --type: var(--c1); }
${L} .st-card[data-pin] { outline: 2px solid var(--accent); outline-offset: -2px; }
${L} .st-card-name { flex: 1; text-align: left; overflow: hidden; text-overflow: ellipsis; }
${L} .st-card > i { position: absolute; inset: auto 0 0; height: 3px; background: var(--type); transform-origin: left; }
${L} .st-badge { font-size: 0.75rem; }
${L} .st-card[data-badge='unknown'] .st-badge { color: var(--accent); font-weight: 700; font-size: 0.95rem; }
${L} .st-card[data-badge='slop'] .st-badge { color: var(--danger); }
${L} .st-card[data-badge='clean'] .st-badge { color: var(--good); }

${L} .st-tail { position: relative; flex: 1 1 11rem; min-height: 8rem; min-width: 0; overflow: hidden; border-radius: 7px; background: color-mix(in oklab, var(--surface) 55%, transparent); }
${L} .st[data-stage='1'] .st-tail { animation: st-open 0.7s ease-out; }
@keyframes st-open { from { opacity: 0; translate: 0 2rem; } }
${L} .st-rack { grid-area: rack; display: flex; flex-direction: column; gap: 0.45rem; min-height: 0; }
${L} .st-rack-info { display: flex; justify-content: space-between; gap: 0.6rem; font-size: 0.78rem; white-space: nowrap; }
${L} .st-stat { display: flex; gap: 0.35rem; align-items: baseline; } ${L} .st-stat b { font-weight: 600; }
${L} .st-stat[data-alarm] b { color: var(--danger); } ${L} .st-stat[data-on] b { color: var(--accent); }
${L} .st-advice { margin: 0; font-size: 0.82rem; min-height: 1.4em; color: var(--dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
${L} .st-floor { position: relative; flex: 1; min-height: 9rem; margin-right: 1.3rem; background: var(--bg); border: 1px solid var(--line); border-radius: 5px; }
${L} .st-glow { position: absolute; inset: 0; overflow: hidden; border-radius: 5px; }
${L} .st-grid { position: absolute; inset: 3px; display: grid; grid-template: repeat(4, 1fr) / repeat(6, 1fr); gap: 3px; touch-action: none; }
${L} .st-slot { position: relative; min-width: 0; min-height: 0; padding: 0; background: transparent; border: 1px dashed color-mix(in oklab, var(--line) 80%, transparent); border-radius: 4px; display: grid; place-items: center; line-height: 1; overflow: hidden; }
${L} .st-slot[data-kind] { border-style: solid; background: color-mix(in oklab, var(--surface) 40%, transparent); }
${L} .st-slot[data-mode='lint'] { border-color: var(--c3); border-width: 2px; }
${L} .st-slot[data-mode='idle'] .st-icon, ${L} .st-slot[data-ghost] .st-icon { opacity: 0.4; }
${L} .st-icon { display: grid; place-items: center; width: 100%; height: 100%; padding: 5px 0 1.05rem; min-height: 0; }
${L} .st-rig { width: 62%; height: 100%; min-height: 0; }
${L} .st-tool .st-rig { width: 26px; height: 26px; }
${L} .st-rig .shell { fill: var(--raised); stroke: var(--text); stroke-width: 1.3; } ${L} .st-rig .vent { fill: var(--dim); }
${L} .st-rig .line { fill: none; stroke: var(--text); stroke-width: 1.3; } ${L} .st-rig .blade { fill: var(--c2); }
${L} .st-rig .led { fill: var(--c1); animation: st-led 1.3s steps(2) infinite; }
${L} .st-slot[data-mode='lint'] .led { fill: var(--c3); }
${L} .st-slot[data-mode='idle'] .led, ${L} .st-slot[data-ghost] .led, ${L} .st-tool .led { animation: none; fill: var(--dim); }
@keyframes st-led { 50% { opacity: 0.25; } }
${L} .st-slot[data-kind='4'] .spin { transform-origin: 16px 16px; animation: st-spin 0.9s linear infinite; }
@keyframes st-spin { to { rotate: 360deg; } }
${L} .st-temp { position: absolute; right: 4px; bottom: 3px; font-size: 0.7rem; }
${L} .st-gain { position: absolute; left: 4px; bottom: 3px; font-size: 0.7rem; color: var(--dim); }
${L} .st-slot:not([data-kind]) .st-temp { color: var(--dim); }
${L} .st-slot[data-moved] .st-temp { color: var(--text); font-weight: 700; }
${L} .st-slot[data-heat='cool'] .st-gain { color: var(--c2); font-weight: 700; }
${L} .st-slot[data-heat='warm'] .st-gain { color: var(--accent); }
${L} .st-slot[data-heat='hot'] .st-gain, ${L} .st-slot[data-heat='hot'] .st-temp { color: var(--danger); font-weight: 700; }
${L} .st-mode { position: absolute; left: 4px; top: 4px; font-size: 0.68rem; }
${L} .st-door { position: absolute; left: calc(100% + 3px); top: 0; bottom: 0; width: 1.1rem; writing-mode: vertical-rl; text-align: center; font-size: 0.72rem; color: var(--dim); border: 1px solid var(--line); border-left: 3px solid var(--c2); border-radius: 0 4px 4px 0; }
${L} .st-dark { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; background: rgb(0 0 0 / 0.78); border-radius: 5px; }
${L} .st-shelf { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.3rem; }
${L} .st-shelf .st-tool { display: flex; flex-direction: column; align-items: center; gap: 0.1rem; padding: 0.25rem 0.2rem; line-height: 1.2; text-align: center; }
${L} .st-brushes { display: flex; gap: 0.3rem; margin-top: 0.3rem; }
${L} .st-brushes .st-tool { flex: 1; }
${L} .st-tool { font-size: 0.74rem; padding: 0.15rem 0.45rem; white-space: nowrap; overflow: hidden; }
${L} .st-tool[aria-pressed='true'] { border-color: var(--accent); background: color-mix(in oklab, var(--accent) 18%, var(--raised)); }
${L} .st-tool[data-poor] { color: var(--dim); } ${L} .st-tool[data-poor] .st-rig { opacity: 0.45; }
${L} .st-tool:not([data-poor]) .num { color: var(--accent); }

${L} .st-advert { position: absolute; right: 1.4rem; bottom: 1.4rem; display: flex; flex-direction: column; align-items: flex-start; gap: 0.15rem; padding: 0.9rem 1.4rem 1rem; text-align: left;
  background: oklch(0.93 0.05 230); color: oklch(0.25 0.06 250); border: 0; border-radius: 3px; box-shadow: 0 10px 30px rgb(0 0 0 / 0.45); animation: st-arrive 0.7s cubic-bezier(0.2, 1.3, 0.4, 1); z-index: 3; }
${L} .st-advert small { opacity: 0.7; } ${L} .st-advert strong { font-size: 1.7rem; line-height: 1.1; }
${L} .st-advert em { margin-top: 0.5rem; font-style: normal; font-weight: 600; background: oklch(0.45 0.16 260); color: white; padding: 0.3rem 0.9rem; border-radius: 99px; }
@keyframes st-arrive { from { transform: translateY(130%); } }
${L} .st-broke { position: absolute; left: 50%; top: 21rem; translate: -50%; width: max-content; max-width: 90%; display: flex; gap: 1rem; align-items: center; padding: 0.9rem 1.2rem; background: var(--surface); border: 1px solid var(--danger); border-radius: 7px; box-shadow: 0 8px 30px rgb(0 0 0 / 0.5); z-index: 30; }
${L} .st-curtain { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 1rem; background: var(--bg); z-index: 40; text-align: center; }
${L} .st-pitches { display: grid; grid-template-columns: repeat(3, minmax(0, 15rem)); gap: 1rem; }
${L} .st-pitch { display: grid; grid-template-rows: auto auto 1fr auto; gap: 0.5rem; padding: 1.2rem 1.1rem; text-align: left; min-height: 14rem; }
${L} .st-pitch:hover { background: color-mix(in oklab, var(--accent) 12%, var(--raised)); transform: translateY(-3px); }
${L} .st-pitch-glyph { font-size: 1.9rem; } ${L} .st-pitch b { font-size: 1.15rem; } ${L} .st-pitch .num { font-size: 0.8rem; color: var(--accent); }
${L} .st-curtain p { font-size: 1.5rem; } ${L} .st-curtain .bar { width: 16rem; }

.st-pad-note { font-size: 0.8rem; margin: 0.2rem 0 0; }
.st-books { font-size: 0.8rem; display: grid; grid-template-columns: 1fr 1fr; column-gap: 1rem; row-gap: 0.1rem; }
.st-books .num { white-space: nowrap; }
.st-prefs { margin-top: 0.6rem; font-size: 0.85rem; } .st-prefs p { margin: 0.3rem 0 0; }
.st-checks { display: flex; gap: 0.8rem; flex-wrap: wrap; }
.st-pref { display: block; margin-top: 0.3rem; } .st-pref input { width: 100%; accent-color: var(--accent); }

@media (max-width: 900px) {
  ${L} { overflow: auto; } ${L} .st { height: auto; }
  ${L} .st[data-stage='3'] { display: flex; }
  ${L} .st-tail { flex: 0 0 14rem; } ${L} .st-floor { flex: 0 0 15rem; }
  ${L} .st-current { grid-template-columns: 1fr; } ${L} .st-q, ${L} .st-ship, ${L} .st-current > .bar { grid-area: auto; }
  ${L} .st-pitches { grid-template-columns: 1fr; } ${L} .st-pitch { min-height: 0; }
  ${L} .st[data-stage] .st-dev { display: grid; grid-template: 5.5rem auto / 8.5rem minmax(0, 1fr); height: auto; gap: 0.3rem 0; border: 0; }
  ${L} .st-dev-text { grid-area: 2 / 1 / 3 / 3; align-self: start; } ${L} .st-figure { grid-area: 1 / 1; border-bottom: 5px solid var(--raised); } ${L} .st[data-stage] .st-dev-line { white-space: normal; }
  ${L} .st-things { grid-area: 1 / 2; align-self: stretch; justify-content: flex-start; gap: 0.5rem; padding: 0; overflow: hidden; border-bottom: 5px solid var(--raised); }
}
@media (max-width: 600px) {
  ${L} .st-wide, ${L} .st .st-card-name { display: none; }
  ${L} .st-board { flex-basis: 15rem; } ${L} .st .st-col, ${L} .st .st-lane { font-size: 0.68rem; } ${L} .st .st-lane { padding: 0.15rem 0.25rem; }
  ${L} .st-lane-head .num { font-size: 0.58rem; } ${L} .st .st-lane-head { white-space: nowrap; }
  ${L} .st .st-card { justify-content: space-between; padding: 0 0.15rem; } ${L} .st .st-badge { font-size: 0.64rem; }
  ${L} .st .st-seats { width: 11cqw; gap: 1px; } ${L} .st .st-seat { width: 9px; height: 11px; }
  ${L} .st .st-hire { font-size: 0.6rem; padding: 0 0.2rem; margin-top: 0.1rem; }
  ${L} .st-rack-info { flex-wrap: wrap; gap: 0 0.6rem; } ${L} .st-advice { white-space: normal; }
  ${L} .st-gain { left: auto; right: 4px; top: 4px; bottom: auto; font-size: 0.62rem; } ${L} .st-temp { font-size: 0.64rem; }
  ${L} .st-tool { white-space: normal; font-size: 0.66rem; } ${L} .st-things { gap: 0.3rem; } ${L} .st-thing { font-size: 1.35rem; }
  ${L} .st-type { width: 7rem; } ${L} .st-desk { flex-basis: 10rem; }
}
`;
