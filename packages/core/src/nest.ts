import { createParamDecorator, type ExecutionContext, Injectable, type PipeTransform, SetMetadata, BadRequestException } from '@nestjs/common';
import type { Role } from '@platform/contracts';
import type { z } from 'zod';

/** Injection token for the database connection. */
export const DB = Symbol('DB');
/** Injection tokens for the secret store and the job queue. */
export const SECRETS = Symbol('SECRETS');
export const JOBS = Symbol('JOBS');
/** The sources of evidence that modules offer to the daily checklist. */
export const EVIDENCE = Symbol('EVIDENCE');
/** The sources of closet readings that modules offer to the closet inspections. */
export const ENVIRONMENT = Symbol('ENVIRONMENT');

export interface CurrentSession {
  userId: string;
  orgId: string;
  email: string;
  role: Role;
  permissions: string[];
  mustChangePassword: boolean;
  /** The organization asks for a second factor and this account has none yet. */
  mustEnrollTwoFactor: boolean;
  csrfToken: string;
  tokenHash: string;
}

export interface PlatformRequest {
  id: string;
  ip: string;
  method: string;
  url: string;
  headers: Record<string, string | string[] | undefined>;
  cookies: Record<string, string | undefined>;
  session?: CurrentSession;
}

export type Access = { kind: 'public' } | { kind: 'authenticated' } | { kind: 'permission'; permission: string };

export const ACCESS = 'platform:access';
export const MODULE = 'platform:module';

export const Public = () => SetMetadata(ACCESS, { kind: 'public' } satisfies Access);
export const Authenticated = () => SetMetadata(ACCESS, { kind: 'authenticated' } satisfies Access);
export const Permission = (permission: string) => SetMetadata(ACCESS, { kind: 'permission', permission } satisfies Access);
/** Refuses the controller while the company has the module switched off. */
export const RequiresModule = (id: string) => SetMetadata(MODULE, id);

export const Session = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<PlatformRequest>();
  return request.session;
});

export const RequestId = createParamDecorator((_: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<PlatformRequest>().id;
});

@Injectable()
export class Validate<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new BadRequestException({
      error: 'invalid_input',
      issues: result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    });
  }
}
