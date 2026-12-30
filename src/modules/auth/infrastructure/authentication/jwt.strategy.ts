import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

import {
  AUTH_USER_REPOSITORY,
  type AuthUserRepository,
} from '../../domain/repositories/auth-user.repository';
import { AccessTokenPayload } from '../../domain/services/token-service';
import { AuthenticatedUser } from '../../domain/entities/authenticated-user';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    configService: ConfigService,
    @Inject(AUTH_USER_REPOSITORY)
    private readonly authUserRepository: AuthUserRepository,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    const user = await this.authUserRepository.findById(payload.sub);

    if (!user || user.deletedAt) {
      throw new UnauthorizedException();
    }

    if (payload.passwordVersion !== user.passwordVersion) {
      throw new UnauthorizedException(
        'Password has been changed. Please log in again.',
      );
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      emailVerified: user.emailVerifiedAt !== null,
      // Read from the row, never from a token claim, so revoking a role
      // takes effect on the next request.
      role: user.role,
    };
  }
}
