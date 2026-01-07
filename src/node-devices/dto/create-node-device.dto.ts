import { ArrayNotEmpty, IsArray, IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';

export class CreateNodeDeviceDto {
  @IsString()
  @IsOptional()
  userId?: string;

  @ValidateIf((o) => Array.isArray(o.userIds))
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @ValidateIf((o) => typeof o.userIds === 'string')
  @IsString()
  @IsNotEmpty()
  userIds!: string[] | string;

  @IsString()
  @IsNotEmpty()
  nodeDeviceId!: string;
}
