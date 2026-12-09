import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { buildProject, GeneratedProject, zipProject } from '../../common/codegen/builder';
import { DocStore } from '../../common/store/doc.store';
import { SpecsService } from '../specs/specs.service';
import { GenerateDto } from './dto/generate.dto';

@Injectable()
export class GeneratorService {
  constructor(private store: DocStore, private specs: SpecsService) {}

  async generate(dto: GenerateDto) {
    const project = buildProject(await this.specs.model(dto.specId), { grouping: dto.grouping, name: dto.name });
    const id = 'gen_' + randomBytes(5).toString('hex');
    this.store.put('generations', id, project, 30);
    return this.describe(id, project);
  }
  describe(id: string, p: GeneratedProject) {
    return {
      id, name: p.name, summary: p.summary,
      files: Object.entries(p.files).map(([path, c]) => ({ path, bytes: Buffer.byteLength(c) })),
      tools: p.manifest.operations.map((o: any) => ({ toolName: o.toolName, method: o.method, path: o.path, summary: o.summary, security: o.security, pagination: o.pagination?.style ?? null, example: o.example, inputSchema: o.inputSchema })),
      groups: p.manifest.groups,
    };
  }
  get(id: string): GeneratedProject {
    const p = this.store.get<GeneratedProject>('generations', id);
    if (!p) throw new NotFoundException('unknown generation');
    return p;
  }
  describeById(id: string) { return this.describe(id, this.get(id)); }
  file(id: string, path: string) {
    const c = this.get(id).files[path];
    if (c === undefined) throw new NotFoundException('no such file');
    return c;
  }
  zip(id: string) { const p = this.get(id); return { name: p.name, buf: zipProject(p) }; }
}
