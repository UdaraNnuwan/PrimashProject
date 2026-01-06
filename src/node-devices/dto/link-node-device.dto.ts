import { IsNotEmpty, IsString } from 'class-validator';

export class LinkNodeDeviceDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  nodeDeviceId!: string;

  @IsString()
  @IsNotEmpty()
  macAddress!: string;
}
