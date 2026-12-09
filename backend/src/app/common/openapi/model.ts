export type ParamIn = 'path' | 'query' | 'header' | 'cookie';
export interface ParamDef { name: string; in: ParamIn; required: boolean; schema: any; description?: string }
export interface BodyDef { required: boolean; contentType: 'application/json' | 'application/x-www-form-urlencoded'; schema: any }
export interface OpDef {
  operationId: string; method: string; path: string; summary?: string; description?: string; tags: string[]; deprecated: boolean;
  params: ParamDef[]; body?: BodyDef;
  /** OR of ANDs: [[schemeA, schemeB], [schemeC]]; empty array = public endpoint */
  security: string[][];
  scopes: Record<string, string[]>;
  responseSchema?: any; successStatus?: string;
  /** set when the operation cannot be converted (e.g. multipart upload) */
  unsupported?: string;
}
export type AuthKind = 'apiKey' | 'http-bearer' | 'http-basic' | 'oauth2-cc' | 'unsupported';
export interface AuthScheme { name: string; kind: AuthKind; in?: 'header' | 'query' | 'cookie'; keyName?: string; tokenUrl?: string; scopes?: string[]; description?: string; note?: string }
export interface ApiModel {
  format: 'swagger2' | 'openapi3.0' | 'openapi3.1';
  title: string; version: string; description?: string; baseUrl: string;
  schemes: AuthScheme[]; operations: OpDef[]; warnings: string[];
}
