export interface SampleInfo { id: string; label: string }
export interface OpSummary { operationId: string; method: string; path: string; summary?: string; tags: string[]; auth: string[]; unsupported?: string }
export interface Analysis { id: string; title: string; version: string; format: string; baseUrl: string; warnings: string[]; securitySchemes: { name: string; kind: string }[]; operations: OpSummary[] }
export interface ToolSummary { toolName: string; method: string; path: string; summary: string; security: string[][]; pagination: string | null; example: Record<string, unknown>; inputSchema: any }
export interface GenSummary { name: string; title: string; version: string; format: string; grouping: string; operationsTotal: number; operationsConverted: number; operationsSkipped: { operationId: string; reason: string }[]; tools: number; authSchemes: { name: string; kind: string; env: string[] }[]; paginated: string[]; warnings: string[] }
export interface Generation { id: string; name: string; summary: GenSummary; files: { path: string; bytes: number }[]; tools: ToolSummary[]; groups: { name: string; operations: string[] }[] }
export interface PlaygroundStart { sessionId: string; mockBaseUrl: string; tools: { name: string; description: string; inputSchema: any }[] }
export interface PlaygroundCall { isError: boolean; latencyMs: number; content: { type: string; text: string }[]; upstreamRequests: { method: string; path: string; auth?: string }[] }
export interface ConversionReport { generatedAt: string; node: string; conversionRate: number; toolCallSuccessRate: number; total: { specs: number; operationsTotal: number; operationsConverted: number; callsAttempted: number; callsSucceeded: number }; rows: { spec: string; format: string; grouping: string; operationsTotal: number; operationsConverted: number; tools: number; callsAttempted: number; callsSucceeded: number; generationMs: number; generatedFiles: number; generatedLoc: number }[] }
export interface StaticSample { analysis: Analysis; generation: Generation; files: Record<string, string>; zip: string }
export interface Recording { tool: string; arguments: unknown; result: PlaygroundCall }
