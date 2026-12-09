import { BadRequestException, Injectable, UnprocessableEntityException } from '@nestjs/common';
import { createHash } from 'crypto';
import { lookup } from 'dns/promises';
import { isIP } from 'net';
import { DocStore } from '../../common/store/doc.store';
import { loadSpec, SpecError } from '../../common/openapi/parse';
import { ApiModel } from '../../common/openapi/model';
import { SamplesService } from '../samples/samples.service';

const isPrivate = (ip: string) => /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|::1|fc|fd|fe80)/i.test(ip);

@Injectable()
export class SpecsService {
  constructor(private store: DocStore, private samples: SamplesService) {}

  async fetchUrl(url: string): Promise<string> {
    let u: URL;
    try { u = new URL(url); } catch { throw new BadRequestException('invalid URL'); }
    if (!/^https?:$/.test(u.protocol)) throw new BadRequestException('only http/https URLs are allowed');
    const addrs = isIP(u.hostname) ? [{ address: u.hostname }] : await lookup(u.hostname, { all: true }).catch(() => { throw new BadRequestException('could not resolve host'); });
    if (process.env.ALLOW_PRIVATE_URLS !== '1' && addrs.some((a) => isPrivate(a.address))) throw new BadRequestException('URL resolves to a private/loopback address (SSRF protection)');
    const res = await fetch(u, { redirect: 'error', signal: AbortSignal.timeout(10_000), headers: { accept: 'application/json, application/yaml, text/yaml, */*' } }).catch((e) => { throw new BadRequestException(`fetch failed: ${e.message}`); });
    if (!res.ok) throw new BadRequestException(`fetch failed: HTTP ${res.status}`);
    const text = await res.text();
    if (text.length > 3_000_000) throw new BadRequestException('spec larger than 3 MB');
    return text;
  }

  /** Parse + validate + normalize a spec from a sample id, pasted/uploaded text, or a URL. Stores the text under a content hash. */
  async analyze(input: { sampleId?: string; spec?: string; url?: string }) {
    const text = input.sampleId ? this.samples.text(input.sampleId) : input.spec ?? (input.url ? await this.fetchUrl(input.url) : undefined);
    if (!text) throw new BadRequestException('provide sampleId, spec or url');
    let model: ApiModel;
    try { model = await loadSpec(text); } catch (e) {
      if (e instanceof SpecError) throw new UnprocessableEntityException({ message: e.message, details: e.details });
      throw e;
    }
    const id = createHash('sha256').update(text).digest('hex').slice(0, 16);
    this.store.put('specs', id, { text });
    return { id, title: model.title, version: model.version, format: model.format, baseUrl: model.baseUrl, warnings: model.warnings,
      securitySchemes: model.schemes.map((s) => ({ name: s.name, kind: s.kind })),
      operations: model.operations.map((o) => ({ operationId: o.operationId, method: o.method, path: o.path, summary: o.summary, tags: o.tags, auth: o.security.map((a) => a.join('+')), unsupported: o.unsupported })) };
  }

  async model(specId: string): Promise<ApiModel> {
    const d = this.store.get<{ text: string }>('specs', specId);
    if (!d) throw new BadRequestException('unknown specId; analyze the spec first');
    return loadSpec(d.text);
  }
}
