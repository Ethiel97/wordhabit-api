import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../domain/entities/authenticated-user';
import { UserRole } from '../domain/entities/user-role';

/**
 * Runs after the global JwtAuthGuard, which has already loaded the user.
 * Without one (a route also marked `@Public()`), it refuses.
 */
@Injectable()
export class AdminOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();

    if (user?.role !== UserRole.ADMIN) throw new ForbiddenException();

    return true;
  }
}

/**
 * Reserves a route, or a whole controller, for admins. It applies the
 * guard itself rather than leaving metadata for one to read, so a route
 * cannot carry the decorator and still go unguarded.
 */
export const AdminOnly = () => applyDecorators(UseGuards(AdminOnlyGuard));
