import { Command } from '@nestjs/cqrs';
import type { LanguageCode } from '../../../vocabulary/domain/entities/language-code';

export interface BackfillQuizMaterialItemResult {
  term: string;
  status: 'ENRICHED' | 'SKIPPED' | 'FAILED';
  reason?: string;
}

export interface BackfillQuizMaterialResult {
  /** Words still missing scenarios in this language, before the run. */
  remaining: number;
  requestedCount: number;
  enrichedCount: number;
  skippedCount: number;
  failedCount: number;
  items: BackfillQuizMaterialItemResult[];
}

/**
 * Writes Real-World scenarios in one reader's language for words of one
 * target language that have none in it yet.
 *
 * Per pair, like the definition backfill: ingestion writes scenarios in
 * the batch's explanation language only, so a word first written for a
 * French reader never gains English situations on its own.
 *
 * Idempotent by construction: it only ever selects words missing the
 * language, so a run that dies halfway leaves nothing to undo — the
 * next run picks up the leftovers.
 */
export class BackfillQuizMaterialCommand extends Command<BackfillQuizMaterialResult> {
  constructor(
    public readonly targetLanguage: LanguageCode,
    public readonly scenarioLanguage: LanguageCode,
    public readonly count: number,
  ) {
    super();
  }
}
