import type { LayerId, LayerModule, UpgradeDef } from './types.ts';
import { sharedUpgrades } from './meta.ts';

export const LAYER_ORDER: readonly LayerId[] = ['studio', 'lab', 'web', 'orrery', 'war', 'pool'];

const modules = new Map<LayerId, LayerModule>();
let index: Map<string, { def: UpgradeDef; layer: LayerId | null }> | null = null;

/** Registering an id again replaces it; tests use this to install stubs. */
export function register(module: LayerModule): void {
  modules.set(module.id, module);
  index = null;
}

export function getModule(id: LayerId): LayerModule {
  const m = modules.get(id);
  if (!m) throw new Error(`layer not registered: ${id}`);
  return m;
}

export const allModules = () => LAYER_ORDER.filter((id) => modules.has(id)).map(getModule);

/** `layer` is null for the shared pip and Regard upgrades. */
export function findUpgrade(id: string): { def: UpgradeDef; layer: LayerId | null } | undefined {
  if (!index) {
    index = new Map();
    for (const def of sharedUpgrades) index.set(def.id, { def, layer: null });
    for (const m of allModules()) {
      for (const def of m.upgrades) {
        if (index.has(def.id)) throw new Error(`duplicate upgrade id: ${def.id}`);
        index.set(def.id, { def, layer: m.id });
      }
    }
  }
  return index.get(id);
}
