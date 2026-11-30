import { OpenAiVocabularyGenerationProvider } from './openai-vocabulary-generation.provider';
import { LanguageCode } from '../../../../vocabulary/domain/entities/language-code';
import { PartOfSpeech } from '../../../../vocabulary/domain/entities/part-of-speech';
import { WordDifficulty } from '../../../../vocabulary/domain/entities/word-difficulty';

type CreateCall = [
  Record<string, unknown>,
  Record<string, unknown> | undefined,
];

/** The provider with its OpenAI client swapped for a recorder. */
function setup(outputText: string) {
  // The SDK refuses to build without a key; none is ever used here.
  process.env.OPENAI_API_KEY ??= 'test-key';
  const provider = new OpenAiVocabularyGenerationProvider();
  const create = jest.fn<Promise<unknown>, CreateCall>(() =>
    Promise.resolve({ output_text: outputText, usage: {} }),
  );
  (provider as unknown as { client: unknown }).client = {
    responses: { create },
  };
  return { provider, create };
}

const word = {
  wordId: 'w1',
  term: 'candid',
  targetLanguage: LanguageCode.EN,
  partOfSpeech: PartOfSpeech.ADJECTIVE,
  difficulty: WordDifficulty.INTERMEDIATE,
  definitions: [
    { explanationLanguage: LanguageCode.EN, text: 'Frank.' },
    { explanationLanguage: LanguageCode.FR, text: 'Franc.' },
    { explanationLanguage: LanguageCode.ES, text: 'Franco.' },
    { explanationLanguage: LanguageCode.DE, text: 'Offen.' },
  ],
  examples: [{ sentence: 'A candid answer.' }],
};

describe('OpenAiVocabularyGenerationProvider', () => {
  it('runs the scenario backfill on the Flex tier, in the reader language', async () => {
    const { provider, create } = setup('{"items":[]}');

    await provider.generateQuizMaterial({
      words: [word],
      scenarioLanguage: LanguageCode.DE,
    });

    const [body, options] = create.mock.calls[0];
    expect(body.service_tier).toBe('flex');
    expect(typeof options?.timeout).toBe('number');

    const prompt = JSON.stringify(body.input);
    expect(prompt).toContain('in DE, and set `language` to DE');
    // Only the reader's sense and the term's own are sent.
    expect(prompt).toContain('Offen.');
    expect(prompt).toContain('Frank.');
    expect(prompt).not.toContain('Franc.');
    expect(prompt).not.toContain('Franco.');
  });

  it('runs the definition backfill on the Flex tier', async () => {
    const { provider, create } = setup('{"items":[]}');

    await provider.generateDefinitions({
      words: [word],
      explanationLanguage: LanguageCode.DE,
    });

    expect(create.mock.calls[0][0].service_tier).toBe('flex');
  });

  it('keeps the nightly batch on the standard tier, which must land on time', async () => {
    const { provider, create } = setup('{"items":[]}');

    await provider.generateVocabularyBatch({
      count: 1,
      targetLanguage: LanguageCode.DE,
      explanationLanguage: LanguageCode.FR,
      allowedThemeSlugs: ['science-space'],
    });

    const [body, options] = create.mock.calls[0];
    expect(body.service_tier).toBeUndefined();
    expect(options).toBeUndefined();
  });
});
