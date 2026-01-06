import { IsNotEmpty, IsString } from 'class-validator';

export class CreateNodeDeviceDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  nodeDeviceId!: string;
}
