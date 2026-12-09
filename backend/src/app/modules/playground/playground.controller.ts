import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { AppRole, Roles } from '../../../rbac/roles';
import { CallDto, StartDto } from './dto/call.dto';
import { PlaygroundService } from './playground.service';

@Controller('playground')
export class PlaygroundController {
  constructor(private pg: PlaygroundService) {}
  @Post('start') @Roles(AppRole.Admin, AppRole.Operator) start(@Body() d: StartDto) { return this.pg.start(d.generationId); }
  @Get(':id') info(@Param('id') id: string) { return this.pg.info(id); }
  @Post(':id/call') @Roles(AppRole.Admin, AppRole.Operator) call(@Param('id') id: string, @Body() d: CallDto) { return this.pg.call(id, d.tool, d.arguments); }
  @Delete(':id') @Roles(AppRole.Admin, AppRole.Operator) async stop(@Param('id') id: string) { await this.pg.stop(id); return { ok: true }; }
}
