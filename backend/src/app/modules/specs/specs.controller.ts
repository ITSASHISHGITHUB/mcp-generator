import { Body, Controller, Post } from '@nestjs/common';
import { AppRole, Roles } from '../../../rbac/roles';
import { AnalyzeDto } from './dto/analyze.dto';
import { SpecsService } from './specs.service';

@Controller('specs')
export class SpecsController {
  constructor(private specs: SpecsService) {}
  @Post('analyze') @Roles(AppRole.Admin, AppRole.Operator) analyze(@Body() dto: AnalyzeDto) { return this.specs.analyze(dto); }
}
