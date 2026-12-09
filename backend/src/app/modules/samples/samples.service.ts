import { Injectable, NotFoundException } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';

export const SAMPLE_FILES = [
  { id: 'pet-adoption', file: 'pet-adoption.oas3.yaml', label: 'Pet Adoption API (OpenAPI 3.0, apiKey)' },
  { id: 'task-tracker', file: 'task-tracker.swagger2.json', label: 'Task Tracker API (Swagger 2.0, basic + apiKey query)' },
  { id: 'billing', file: 'billing.oas31.yaml', label: 'Invoice & Payments API (OpenAPI 3.1, OAuth2 client-credentials)' },
];

@Injectable()
export class SamplesService {
  private dir = process.env.SAMPLES_DIR || join(process.cwd(), 'samples');
  list() { return SAMPLE_FILES.map(({ id, label }) => ({ id, label })); }
  text(id: string) {
    const s = SAMPLE_FILES.find((x) => x.id === id);
    if (!s) throw new NotFoundException('unknown sample');
    return readFileSync(join(this.dir, s.file), 'utf8');
  }
}
