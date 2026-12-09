import { Module } from '@nestjs/common';
import { GeneratorModule } from '../generator/generator.module';
import { PlaygroundController } from './playground.controller';
import { PlaygroundService } from './playground.service';
@Module({ imports: [GeneratorModule], controllers: [PlaygroundController], providers: [PlaygroundService] })
export class PlaygroundModule {}
