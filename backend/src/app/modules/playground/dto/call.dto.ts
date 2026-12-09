import { IsObject, IsOptional, IsString } from 'class-validator';
export class StartDto { @IsString() generationId!: string; }
export class CallDto { @IsString() tool!: string; @IsOptional() @IsObject() arguments?: Record<string, any>; }
