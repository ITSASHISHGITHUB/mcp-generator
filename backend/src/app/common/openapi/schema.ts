const DROP = new Set(['xml', 'externalDocs', 'discriminator', 'deprecated', 'x-', 'example', 'examples', 'readOnly', 'writeOnly']);

/** Converts an OpenAPI schema object (2.0 / 3.0 / 3.1 dialects) to plain JSON Schema (draft-07 compatible, ajv friendly). */
export function toJsonSchema(s: any, depth = 0, keepExamples = false): any {
  if (s === true || s === false) return s;
  if (!s || typeof s !== 'object') return {};
  if (depth > 9 || s.$ref) return {}; // unresolved circular ref: accept anything below this depth
  if (Array.isArray(s)) return s.map((x) => toJsonSchema(x, depth + 1, keepExamples));
  const o: any = {};
  for (const [k, v] of Object.entries(s)) {
    if (k.startsWith('x-') || (DROP.has(k) && !(keepExamples && (k === 'example' || k === 'examples')))) continue;
    if (k === 'properties' && v && typeof v === 'object') o.properties = Object.fromEntries(Object.entries(v).map(([pk, pv]) => [pk, toJsonSchema(pv, depth + 1, keepExamples)]));
    else if (['items', 'additionalProperties', 'not', 'if', 'then', 'else'].includes(k)) o[k] = typeof v === 'object' ? toJsonSchema(v, depth + 1, keepExamples) : v;
    else if (['allOf', 'anyOf', 'oneOf'].includes(k)) o[k] = (v as any[]).map((x) => toJsonSchema(x, depth + 1, keepExamples));
    else if (k === 'nullable') continue;
    else if (k === 'exclusiveMinimum' && v === true) { o.exclusiveMinimum = s.minimum; delete o.minimum; }
    else if (k === 'exclusiveMaximum' && v === true) { o.exclusiveMaximum = s.maximum; delete o.maximum; }
    else if (k === 'exclusiveMinimum' && v === false) continue;
    else if (k === 'exclusiveMaximum' && v === false) continue;
    else o[k] = v;
  }
  if (s.nullable === true) o.type = Array.isArray(o.type) ? [...new Set([...o.type, 'null'])] : o.type ? [o.type, 'null'] : undefined;
  if (o.type === undefined) delete o.type;
  return o;
}

/** Deterministic example value for a JSON Schema (used for tool-call examples, mock responses and tests). */
export function exampleFor(schema: any, name = 'value', depth = 0): any {
  if (!schema || typeof schema !== 'object' || depth > 5) return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.const !== undefined) return schema.const;
  if (schema.enum?.length) return schema.enum[0];
  if (schema.allOf) return Object.assign({}, ...schema.allOf.map((x: any) => exampleFor(x, name, depth + 1)));
  const alt = schema.oneOf?.[0] ?? schema.anyOf?.[0];
  if (alt) return exampleFor(alt, name, depth + 1);
  const t = Array.isArray(schema.type) ? schema.type.find((x: string) => x !== 'null') : schema.type;
  switch (t) {
    case 'object': case undefined: {
      if (t === undefined && !schema.properties) return {};
      const props = Object.entries<any>(schema.properties ?? {});
      const req = new Set<string>(schema.required ?? []);
      const pick = props.filter(([k]) => req.has(k)).concat(props.filter(([k]) => !req.has(k)).slice(0, 4));
      return Object.fromEntries(pick.map(([k, v]) => [k, exampleFor(v, k, depth + 1)]));
    }
    case 'array': return Array.from({ length: Math.max(schema.minItems ?? 0, 2) }, () => exampleFor(schema.items, name, depth + 1));
    case 'integer': return Math.max(1, Math.ceil(schema.minimum ?? 1), Number.isFinite(schema.exclusiveMinimum) ? Math.floor(schema.exclusiveMinimum) + 1 : 1);
    case 'number': return Math.max(1.5, schema.minimum ?? 1.5, Number.isFinite(schema.exclusiveMinimum) ? schema.exclusiveMinimum + 1 : 1.5);
    case 'boolean': return true;
    case 'string': {
      const f = schema.format;
      if (f === 'date-time') return '2025-01-15T10:30:00Z';
      if (f === 'date') return '2025-01-15';
      if (f === 'email') return 'ada@example.test';
      if (f === 'uri' || f === 'url') return 'https://example.test/' + name;
      if (f === 'uuid') return '3f2b8c1e-5d4a-4e7b-9a10-2c6d8e9f0a1b';
      const s = `${name}-1`;
      return s.length < (schema.minLength ?? 0) ? s.padEnd(schema.minLength, 'x') : s.slice(0, schema.maxLength ?? 200);
    }
    default: return null;
  }
}
