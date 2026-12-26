import { register } from '../core/registry.ts';
import studio from './studio/index.ts';
import lab from './lab/index.ts';
import web from './web/index.ts';
import orrery from './orrery/index.ts';
import war from './war/index.ts';
import pool from './pool/index.ts';

for (const m of [studio, lab, web, orrery, war, pool]) register(m);
