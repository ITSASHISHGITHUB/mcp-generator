import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { Public } from '../../../rbac/roles';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Public() @Post('login') @HttpCode(200) login(@Body() dto: LoginDto) { return this.auth.login(dto.username, dto.password); }
  @Get('me') me(@Req() req: any) { return { username: req.user.sub, role: req.user.role }; }
}
