import { IsOptional, IsString, MaxLength } from 'class-validator';
export class AnalyzeDto {
  @IsOptional() @IsString() sampleId?: string;
  @IsOptional() @IsString() @MaxLength(3_000_000) spec?: string;
  @IsOptional() @IsString() @MaxLength(2000) url?: string;
}
