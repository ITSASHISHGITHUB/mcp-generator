import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AppRole } from '../../../rbac/roles';

@Injectable()
export class AuthService implements OnModuleInit {
  private users: { username: string; hash: string; role: AppRole }[] = [];
  constructor(private jwt: JwtService) {}
  async onModuleInit() {
    const c = Number(process.env.BCRYPT_COST || 10);
    // DEMO credentials only - override via env in any real deployment.
    this.users = [
      { username: process.env.ADMIN_USER || 'admin', hash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin-demo', c), role: AppRole.Admin },
      { username: process.env.OPERATOR_USER || 'dev', hash: await bcrypt.hash(process.env.OPERATOR_PASSWORD || 'dev-demo', c), role: AppRole.Operator },
      { username: process.env.VIEWER_USER || 'viewer', hash: await bcrypt.hash(process.env.VIEWER_PASSWORD || 'viewer-demo', c), role: AppRole.Viewer },
    ];
  }
  async login(username: string, password: string) {
    const u = this.users.find((x) => x.username === username);
    if (!u || !(await bcrypt.compare(password, u.hash))) throw new UnauthorizedException('invalid credentials');
    return { accessToken: await this.jwt.signAsync({ sub: u.username, role: u.role }), user: { username: u.username, role: u.role } };
  }
}
