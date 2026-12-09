import { SetMetadata } from '@nestjs/common';
export enum AppRole { Admin = 'admin', Operator = 'developer', Viewer = 'viewer' }
export const ROLES_KEY = 'roles';
export const IS_PUBLIC = 'isPublic';
export const Roles = (...r: AppRole[]) => SetMetadata(ROLES_KEY, r);
export const Public = () => SetMetadata(IS_PUBLIC, true);
