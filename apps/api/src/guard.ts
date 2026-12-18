import { type CanActivate, type ExecutionContext, ForbiddenException, Inject, Injectable, NotFoundException, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CLIENT_HEADER, CSRF_HEADER } from '@platform/contracts';
import { sameText } from '@platform/core';
import { ACCESS, type Access, DB, MODULE, type PlatformRequest } from '@platform/core/nest';
import type { Db } from '@platform/db';
import { isModuleEnabled } from './enabled-modules.js';
import { findSession, SESSION_COOKIE } from './sessions.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const PASSWORD_CHANGE = 'platform:allow-password-change';
/** Marks what an account that must change its password may still call. */
export const AllowPasswordChange = () => SetMetadata(PASSWORD_CHANGE, true);

/** One gate for every route: authentication, CSRF, permission and module switch. Denies by default. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector, @Inject(DB) private readonly db: Db) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    const access = this.reflector.getAllAndOverride<Access | undefined>(ACCESS, targets);
    if (!access) throw new ForbiddenException({ error: 'forbidden' });

    const request = context.switchToHttp().getRequest<PlatformRequest>();
    const changesData = !SAFE_METHODS.has(request.method);

    if (access.kind === 'public') {
      if (changesData && !request.headers[CLIENT_HEADER]) throw new ForbiddenException({ error: 'csrf' });
      return true;
    }

    const token = request.cookies[SESSION_COOKIE];
    const session = token ? await findSession(this.db, token) : null;
    if (!session) throw new UnauthorizedException({ error: 'unauthenticated' });
    request.session = session;

    if (changesData) {
      const header = request.headers[CSRF_HEADER];
      if (typeof header !== 'string' || !sameText(header, session.csrfToken)) throw new ForbiddenException({ error: 'csrf' });
    }
    if (session.mustChangePassword && !this.reflector.getAllAndOverride<boolean>(PASSWORD_CHANGE, targets)) {
      throw new ForbiddenException({ error: 'password_change_required' });
    }
    if (session.mustEnrollTwoFactor && !this.reflector.getAllAndOverride<boolean>(PASSWORD_CHANGE, targets)) {
      throw new ForbiddenException({ error: 'two_factor_required' });
    }
    if (access.kind === 'permission' && !session.permissions.includes(access.permission)) {
      throw new ForbiddenException({ error: 'forbidden' });
    }
    const moduleId = this.reflector.getAllAndOverride<string | undefined>(MODULE, targets);
    if (moduleId && !(await isModuleEnabled(this.db, session.orgId, moduleId))) {
      throw new NotFoundException({ error: 'module_disabled' });
    }
    return true;
  }
}
