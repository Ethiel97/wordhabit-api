import { IsIn, IsInt, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { LanguageCode } from '../../../vocabulary/domain/entities/language-code';

export class BackfillQuizMaterialRequestDto {
  /** The language of the words to enrich. */
  @IsIn(Object.values(LanguageCode))
  targetLanguage: LanguageCode = LanguageCode.FR;

  /** The reader's language: every situation and question is in it. */
  @IsIn(Object.values(LanguageCode))
  scenarioLanguage: LanguageCode = LanguageCode.FR;

  /**
   * Words to enrich in this run. Capped so one HTTP call cannot queue an
   * hour of reasoning-model time — the corpus backfills over repeated
   * calls, which is also what makes a failed run cheap.
   */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  count: number = 50;
}
