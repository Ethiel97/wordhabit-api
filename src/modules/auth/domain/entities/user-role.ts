/**
 * What an account may do beyond its own data.
 *
 * Same members as the Prisma enum, so the two map by identity. No
 * endpoint writes it: a role is granted in the database, on purpose.
 */
export enum UserRole {
  LEARNER = 'LEARNER',
  ADMIN = 'ADMIN',
}
