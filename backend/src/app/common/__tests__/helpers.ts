import { readFileSync } from 'fs';
import { join } from 'path';
export const SAMPLES = ['pet-adoption.oas3.yaml', 'task-tracker.swagger2.json', 'billing.oas31.yaml'];
export const sample = (f: string) => readFileSync(join(__dirname, '../../../../samples', f), 'utf8');
