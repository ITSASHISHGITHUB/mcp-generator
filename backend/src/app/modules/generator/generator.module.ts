import { Module } from '@nestjs/common';
import { SpecsModule } from '../specs/specs.module';
import { GeneratorController } from './generator.controller';
import { GeneratorService } from './generator.service';
@Module({ imports: [SpecsModule], controllers: [GeneratorController], providers: [GeneratorService], exports: [GeneratorService] })
export class GeneratorModule {}
