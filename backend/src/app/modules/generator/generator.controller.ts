import { Body, Controller, Get, Header, Param, Post, Query, Res } from '@nestjs/common';
import { AppRole, Roles } from '../../../rbac/roles';
import { GenerateDto } from './dto/generate.dto';
import { GeneratorService } from './generator.service';

@Controller('generate')
export class GeneratorController {
  constructor(private gen: GeneratorService) {}
  @Post() @Roles(AppRole.Admin, AppRole.Operator) generate(@Body() dto: GenerateDto) { return this.gen.generate(dto); }
  @Get(':id') get(@Param('id') id: string) { return this.gen.describeById(id); }
  @Get(':id/file') file(@Param('id') id: string, @Query('path') path: string) { return { path, content: this.gen.file(id, path) }; }
  @Get(':id/download')
  download(@Param('id') id: string, @Res() res: any) {
    const { name, buf } = this.gen.zip(id);
    res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${name}.zip"`, 'Content-Length': String(buf.length) }).end(buf);
  }
}
