import { IsIn, IsOptional, IsString, Matches } from 'class-validator';
export class GenerateDto {
  @IsString() specId!: string;
  @IsOptional() @IsIn(['operation', 'tag']) grouping?: 'operation' | 'tag';
  @IsOptional() @IsString() @Matches(/^[A-Za-z0-9 _-]{2,40}$/) name?: string;
}
