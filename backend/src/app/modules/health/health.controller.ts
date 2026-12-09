import { Controller, Get } from '@nestjs/common';
import { Public } from '../../../rbac/roles';
@Controller()
export class HealthController {
  @Public() @Get('health') health() { return { status: 'ok', uptime: Math.round(process.uptime()), ts: Date.now() }; }
}
