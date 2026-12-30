import {
  Controller,
  Get,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { getQueueToken } from '@nestjs/bullmq';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { VOCABULARY_QUEUE } from '../../vocabulary-ingestion/infrastructure/queue/vocabulary-queue.constants';
import { VocabularyIngestionController } from '../../vocabulary-ingestion/presentation/http/vocabulary-ingestion.controller';
import { ThemeController } from '../../vocabulary/presentation/http/theme-controller/theme.controller';
import { VocabularyController } from '../../vocabulary/presentation/http/vocabulary-controller/vocabulary.controller';
import { WaitlistController } from '../../waitlist/presentation/http/waitlist-controller/waitlist.controller';
import { User } from '../domain/entities/user';
import { UserRole } from '../domain/entities/user-role';
import { AUTH_USER_REPOSITORY } from '../domain/repositories/auth-user.repository';
import { JwtAuthGuard } from '../infrastructure/authentication/jwt-auth.guard';
import { JwtStrategy } from '../infrastructure/authentication/jwt.strategy';
import { AdminOnly } from './admin-only.guard';
import { Public } from './public.decorator';

const JWT_SECRET = 'test-secret';

const account = (id: string, role: UserRole): User => ({
  id,
  email: `${id}@example.com`,
  name: id,
  password: 'hashed',
  passwordVersion: 1,
  role,
  emailVerifiedAt: new Date('2026-05-12T00:00:00Z'),
  createdAt: new Date('2026-05-12T00:00:00Z'),
  updatedAt: new Date('2026-05-12T00:00:00Z'),
  deletedAt: null,
});

type Method = 'get' | 'post' | 'patch' | 'delete';
type Route = [method: Method, path: string, body?: object];

const ADMIN_ROUTES: Route[] = [
  ['get', '/waitlist'],
  ['get', '/waitlist/by-email?email=someone@example.com'],
  ['post', '/vocabulary/themes', { name: 'Travel', slug: 'travel' }],
  ['patch', '/vocabulary/themes/t1', { name: 'Travel' }],
  ['delete', '/vocabulary/themes/t1'],
  [
    'post',
    '/vocabulary/words',
    {
      term: 'ephemeral',
      targetLanguage: 'EN',
      difficulty: 'ADVANCED',
      partOfSpeech: 'ADJECTIVE',
      definitions: [{ text: 'Short-lived.', explanationLanguage: 'EN' }],
    },
  ],
  ['post', '/vocabulary-ingestion/generate-batch', { count: 1 }],
  ['post', '/vocabulary-ingestion/backfill-quiz-material', { count: 1 }],
  ['post', '/vocabulary-ingestion/backfill-definitions', { count: 1 }],
];

/** What the app reads with an ordinary account. */
const LEARNER_ROUTES: Route[] = [
  ['get', '/vocabulary/themes/travel'],
  ['get', '/vocabulary/words/w1'],
  ['get', '/vocabulary/words/search?q=ephemeral'],
];

/** What the site and the app read signed out. */
const PUBLIC_ROUTES: Route[] = [
  ['post', '/waitlist', { email: 'someone@example.com' }],
  ['get', '/waitlist/count'],
  ['get', '/vocabulary/themes'],
  ['get', '/vocabulary/words/w1/shared'],
];

@Controller('public-and-admin')
class PublicAndAdminController {
  @Public()
  @AdminOnly()
  @Get()
  read() {
    return 'never reached';
  }
}

/**
 * Over HTTP on purpose: calling a controller method directly skips every
 * guard, so a unit test stays green on a route left open.
 */
describe('AdminOnly', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;
  let accounts: Map<string, User>;
  const execute = jest.fn();
  const add = jest.fn();

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({ secret: JWT_SECRET }),
      ],
      controllers: [
        WaitlistController,
        ThemeController,
        VocabularyController,
        VocabularyIngestionController,
        PublicAndAdminController,
      ],
      providers: [
        JwtStrategy,
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: ConfigService, useValue: { getOrThrow: () => JWT_SECRET } },
        {
          provide: AUTH_USER_REPOSITORY,
          useValue: {
            findById: (id: string) => Promise.resolve(accounts.get(id) ?? null),
          },
        },
        { provide: CommandBus, useValue: { execute } },
        { provide: QueryBus, useValue: { execute } },
        { provide: getQueueToken(VOCABULARY_QUEUE), useValue: { add } },
      ],
    }).compile();

    app = module.createNestApplication();
    // Mirrors main.ts, so an accepted request is one production accepts.
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
    jwt = module.get(JwtService);
  });

  afterAll(() => app.close());

  beforeEach(() => {
    accounts = new Map([
      ['learner', account('learner', UserRole.LEARNER)],
      ['admin', account('admin', UserRole.ADMIN)],
    ]);
    execute.mockReset().mockResolvedValue({});
    add.mockReset().mockResolvedValue({ id: 'job1' });
  });

  const call = async ([method, path, body]: Route, userId?: string) => {
    const pending = request(app.getHttpServer())[method](path);
    if (userId) {
      const token = jwt.sign({
        sub: userId,
        email: `${userId}@example.com`,
        passwordVersion: 1,
      });
      void pending.set('Authorization', `Bearer ${token}`);
    }
    return pending.send(body);
  };

  const workDone = () => execute.mock.calls.length + add.mock.calls.length;

  describe.each(ADMIN_ROUTES)('%s %s', (...route) => {
    it('asks a signed-out caller to sign in', async () => {
      expect((await call(route)).status).toBe(401);
      expect(workDone()).toBe(0);
    });

    it('refuses a learner before any work starts', async () => {
      expect((await call(route, 'learner')).status).toBe(403);
      expect(workDone()).toBe(0);
    });

    it('lets an admin through', async () => {
      expect((await call(route, 'admin')).status).toBeLessThan(300);
      expect(workDone()).toBe(1);
    });
  });

  it.each(LEARNER_ROUTES)('keeps %s %s open to learners', async (...route) => {
    expect((await call(route, 'learner')).status).toBeLessThan(300);
  });

  it.each(PUBLIC_ROUTES)('keeps %s %s public', async (...route) => {
    expect((await call(route)).status).toBeLessThan(300);
  });

  it('honours a revoked role on the next request', async () => {
    const route = ADMIN_ROUTES[0];
    expect((await call(route, 'admin')).status).toBe(200);

    accounts.set('admin', account('admin', UserRole.LEARNER));

    expect((await call(route, 'admin')).status).toBe(403);
  });

  it('refuses a route that is also marked public', async () => {
    const response = await call(['get', '/public-and-admin'], 'admin');
    expect(response.status).toBe(403);
  });
});
