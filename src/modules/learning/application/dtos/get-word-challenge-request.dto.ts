import { IsEnum, IsOptional } from 'class-validator';
import { LanguageCode } from '../../../vocabulary/domain/entities/language-code';

export class GetWordChallengeRequestDto {
  @IsOptional()
  @IsEnum(LanguageCode)
  language?: LanguageCode;
}
