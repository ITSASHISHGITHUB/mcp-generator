import { Global, Module } from '@nestjs/common';
import { RbacModule } from '../rbac/rbac.module';
import { DocStore } from './common/store/doc.store';
import { AuthModule } from './modules/auth/auth.module';
import { GeneratorModule } from './modules/generator/generator.module';
import { HealthModule } from './modules/health/health.module';
import { PlaygroundModule } from './modules/playground/playground.module';
import { SamplesModule } from './modules/samples/samples.module';
import { SpecsModule } from './modules/specs/specs.module';

@Global()
@Module({ providers: [{ provide: DocStore, useFactory: () => new DocStore() }], exports: [DocStore] })
class StoreModule {}

@Module({ imports: [StoreModule, RbacModule, AuthModule, SamplesModule, SpecsModule, GeneratorModule, PlaygroundModule, HealthModule] })
export class AppModule {}
