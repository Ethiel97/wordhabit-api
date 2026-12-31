import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import {
  GetWordChallengeQuery,
  GetWordChallengeResult,
} from '../queries/get-word-challenge.query';
import type { QuizRepository } from '../../domain/repositories/quiz.repository';
import { QUIZ_REPOSITORY } from '../../domain/repositories/quiz.repository';
import { QuizMode, QuizQuestionKind } from '../../domain/entities/quiz';
import { buildQuizQuestions } from '../../domain/services/quiz-question-builder';

const DISTRACTOR_POOL_SIZE = 8;

@QueryHandler(GetWordChallengeQuery)
export class GetWordChallengeHandler implements IQueryHandler<
  GetWordChallengeQuery,
  GetWordChallengeResult
> {
  constructor(
    @Inject(QUIZ_REPOSITORY)
    private readonly quizRepository: QuizRepository,
  ) {}

  async execute(query: GetWordChallengeQuery): Promise<GetWordChallengeResult> {
    const material = await this.quizRepository.findQuizWordMaterial({
      wordId: query.wordId,
      preferredLanguage: query.language,
    });
    if (!material) {
      throw new NotFoundException('Unknown word.');
    }

    const pool = await this.quizRepository.findQuizDistractorPool({
      wordId: query.wordId,
      targetLanguage: material.targetLanguage,
      difficulty: material.difficulty,
      explanationLanguage: material.explanationLanguage,
      limit: DISTRACTOR_POOL_SIZE,
    });

    const question = buildQuizQuestions({
      word: material.target,
      pool,
      scenarios: [],
      mode: QuizMode.MASTERY,
      promptLanguage: material.explanationLanguage,
    }).find((candidate) => candidate.kind === QuizQuestionKind.MEANING);

    if (!question) {
      throw new NotFoundException(
        'Not enough material to build this challenge yet.',
      );
    }

    return {
      wordId: material.target.wordId,
      term: material.target.term,
      question,
    };
  }
}
