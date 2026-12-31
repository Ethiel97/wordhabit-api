import { Query } from '@nestjs/cqrs';
import { QuizQuestion } from '../../domain/entities/quiz';
import { LanguageCode } from '../../../vocabulary/domain/entities/language-code';

export interface GetWordChallengeResult {
  wordId: string;
  term: string;
  question: QuizQuestion;
}

/** Public: keyed on the word and a language, never on a user. */
export class GetWordChallengeQuery extends Query<GetWordChallengeResult> {
  constructor(
    public readonly wordId: string,
    public readonly language: LanguageCode | null,
  ) {
    super();
  }
}
