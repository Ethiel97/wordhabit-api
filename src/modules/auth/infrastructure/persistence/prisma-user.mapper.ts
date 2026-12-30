import { User } from '../../domain/entities/user';
import { UserRole } from '../../domain/entities/user-role';

import type { UserModel as PrismaUser } from 'generated/prisma/models';

export class PrismaUserMapper {
  static toDomain(prismaUser: PrismaUser): User {
    return {
      id: prismaUser.id,
      email: prismaUser.email,
      name: prismaUser.name,
      password: prismaUser.password,
      deletedAt: prismaUser.deletedAt,
      emailVerifiedAt: prismaUser.emailVerifiedAt,
      passwordVersion: prismaUser.passwordVersion,
      role: prismaUser.role as UserRole,
      createdAt: prismaUser.createdAt,
      updatedAt: prismaUser.updatedAt,
    };
  }
}
