import { Controller, Get, Param } from '@nestjs/common';
import { SamplesService } from './samples.service';

@Controller('samples')
export class SamplesController {
  constructor(private samples: SamplesService) {}
  @Get() list() { return this.samples.list(); }
  @Get(':id') get(@Param('id') id: string) { return { id, text: this.samples.text(id) }; }
}
