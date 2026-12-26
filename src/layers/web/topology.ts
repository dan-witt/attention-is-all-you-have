/** The board: 37 nodes in a hexagon of radius 3. Fields and names in design layer 5 order. */
/** `k` is the position within the field's part of the ring. */
export interface NodeDef { i: number; q: number; r: number; ring: number; field: number; k: number; name: string }
export type FaceKind = 'depth' | 'bridge' | 'keystone';
export interface Face { i: number; nodes: [number, number, number]; kind: FaceKind; fields: number[] }

export const FIELDS = [
  { name: 'Compute', glyph: '◆', color: '--c2', nodes: ['Cold Logic', 'Woven Memory', 'Tidal Datacentres', 'Light Looms', 'The Patient Machine', 'Thinking Matter'] },
  { name: 'Robotics', glyph: '⬢', color: '--c6', nodes: ['Soft Hands', 'Swarm Masons', 'Kitchen Droids', 'Self-Repairing Roads', 'Factories That Apologise', 'Universal Fabrication'] },
  { name: 'Medicine', glyph: '✚', color: '--c4', nodes: ['Tremor Cure', 'Grown Organs', 'The Sleep Fix', 'Slow Ageing', 'Memory Prosthesis', 'The Last Hospital'] },
  { name: 'Governance', glyph: '▲', color: '--c5', nodes: ['Honest Statistics', 'Citizen Juries', 'Legible Law', 'Treaty Engines', 'The Long Budget', 'Consent at Scale'] },
  { name: 'Energy', glyph: '✹', color: '--c1', nodes: ['Deep Heat', 'Printed Sunlight', 'Weather Credits', 'Bottled Dawn', 'Grid Without Owners', 'Small Star'] },
  { name: 'Culture', glyph: '●', color: '--c3', nodes: ['Living Museums', 'Every Language', 'Useful Boredom', 'Games Nobody Finishes', 'Shared Dreaming', 'A New Reason'] },
] as const;

export const COMPUTE = 0, ROBOTICS = 1, MEDICINE = 2, GOVERNANCE = 3, ENERGY = 4, CULTURE = 5;
export const RADIUS = 3;
export const CENTRE = 36;

/** Clockwise on screen, starting upper left, so that Compute has the top edge. */
const DIRS = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]] as const;

function buildNodes(): NodeDef[] {
  const out: NodeDef[] = [];
  for (let ring = RADIUS; ring >= 1; ring--) {
    // Offset of this ring within a field's name list: ring 3 first, the capstone last.
    const offset = ring === 3 ? 0 : ring === 2 ? 3 : 5;
    for (let field = 0; field < 6; field++) {
      const corner = DIRS[field]!, along = DIRS[(field + 2) % 6]!;
      for (let k = 0; k < ring; k++) {
        out.push({
          i: out.length, ring, field, k, name: FIELDS[field]!.nodes[offset + k]!,
          q: corner[0] * ring + along[0] * k, r: corner[1] * ring + along[1] * k,
        });
      }
    }
  }
  out.push({ i: out.length, ring: 0, field: -1, k: 0, name: 'Convergence', q: 0, r: 0 });
  return out;
}

export const NODES: readonly NodeDef[] = buildNodes();
const at = new Map(NODES.map((n) => [`${n.q},${n.r}`, n.i]));
const lookup = (q: number, r: number) => at.get(`${q},${r}`);

export const NEIGHBOURS: readonly number[][] = NODES.map((n) =>
  DIRS.map(([q, r]) => lookup(n.q + q, n.r + r)).filter((i) => i !== undefined));
/** Neighbours one ring further out: finishing any of them opens the node. */
export const OUTER: readonly number[][] = NODES.map((n) => NEIGHBOURS[n.i]!.filter((j) => NODES[j]!.ring === n.ring + 1));

export const pairKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;
export const adjacentFields = (a: number, b: number) => Math.abs(a - b) === 1 || Math.abs(a - b) === 5;

function buildFaces(): Face[] {
  const out: Face[] = [];
  for (const n of NODES) {
    for (const [dq, dr] of [[0, 1], [1, -1]] as const) {
      const b = lookup(n.q + 1, n.r), c = lookup(n.q + dq, n.r + dr);
      if (b === undefined || c === undefined) continue;
      const nodes: Face['nodes'] = [n.i, b, c];
      const fields = [...new Set(nodes.map((i) => NODES[i]!.field))].filter((f) => f >= 0);
      const kind = nodes.includes(CENTRE) ? 'keystone' : fields.length === 1 ? 'depth' : 'bridge';
      out.push({ i: out.length, nodes, kind, fields });
    }
  }
  return out;
}

export const FACES: readonly Face[] = buildFaces();
export const FACES_OF: readonly number[][] = NODES.map((n) => FACES.filter((f) => f.nodes.includes(n.i)).map((f) => f.i));
export const CAPSTONES: readonly number[] = NODES.filter((n) => n.ring === 1).map((n) => n.i);
/** The order in which the runaway solves everything. */
export const ALPHABETICAL: readonly number[] = NODES.map((n) => n.i)
  .sort((a, b) => (NODES[a]!.name < NODES[b]!.name ? -1 : 1));
