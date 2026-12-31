import { NotFoundException } from '@nestjs/common';
import { GetWordChallengeHandler } from './get-word-challenge.handler';
import { GetWordChallengeQuery } from '../queries/get-word-challenge.query';
import { QuizQuestionKind } from '../../domain/entities/quiz';
import type {
  FindQuizWordMaterialParams,
  QuizRepository,
  QuizWordMaterial,
} from '../../domain/repositories/quiz.repository';
import type { QuizDistractorWord } from '../../domain/services/quiz-question-builder';
import { LanguageCode } from '../../../vocabulary/domain/entities/language-code';
import { PartOfSpeech } from '../../../vocabulary/domain/entities/part-of-speech';
import { WordDifficulty } from '../../../vocabulary/domain/entities/word-difficulty';

const material: QuizWordMaterial = {
  target: {
    wordId: 'w1',
    term: 'laconique',
    partOfSpeech: PartOfSpeech.ADJECTIVE,
    definitions: ['Qui s’exprime en très peu de mots.'],
    examples: [],
    synonyms: [],
    antonyms: [],
  },
  targetLanguage: LanguageCode.FR,
  difficulty: WordDifficulty.INTERMEDIATE,
  explanationLanguage: LanguageCode.FR,
  scenarios: [],
};

const pool = (definitions: string[]): QuizDistractorWord[] =>
  definitions.map((definition, index) => ({
    term: `mot ${index}`,
    partOfSpeech: PartOfSpeech.ADJECTIVE,
    definitions: [definition],
    synonyms: [],
  }));

class FakeRepository implements Partial<QuizRepository> {
  materialParams: FindQuizWordMaterialParams[] = [];

  constructor(
    private readonly found: QuizWordMaterial | null,
    private readonly distractors: QuizDistractorWord[],
  ) {}

  findQuizWordMaterial = (params: FindQuizWordMaterialParams) => {
    this.materialParams.push(params);
    return Promise.resolve(this.found);
  };

  findQuizDistractorPool = () => Promise.resolve(this.distractors);
}

const handlerFor = (repository: FakeRepository) =>
  new GetWordChallengeHandler(repository as unknown as QuizRepository);

describe('GetWordChallengeHandler', () => {
  it('asks what the word means, in the requested language', async () => {
    const repository = new FakeRepository(
      material,
      pool(['Très bavard.', 'Plein de joie.', 'Qui change souvent.']),
    );

    const challenge = await handlerFor(repository).execute(
      new GetWordChallengeQuery('w1', LanguageCode.FR),
    );

    expect(repository.materialParams).toEqual([
      { wordId: 'w1', preferredLanguage: LanguageCode.FR },
    ]);
    expect(challenge.term).toBe('laconique');
    expect(challenge.question.kind).toBe(QuizQuestionKind.MEANING);
    expect(challenge.question.prompt).toBe('Que signifie « laconique » ?');
    expect(challenge.question.options).toHaveLength(4);
    expect(challenge.question.options[challenge.question.correctIndex]).toBe(
      'Qui s’exprime en très peu de mots.',
    );
  });

  it('refuses an unknown word', async () => {
    await expect(
      handlerFor(new FakeRepository(null, [])).execute(
        new GetWordChallengeQuery('nope', null),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a word whose corpus cannot fill the options', async () => {
    await expect(
      handlerFor(new FakeRepository(material, pool(['Très bavard.']))).execute(
        new GetWordChallengeQuery('w1', LanguageCode.FR),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
