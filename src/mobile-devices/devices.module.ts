import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { MobileDevice, MobileDeviceSchema } from './device.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: MobileDevice.name, schema: MobileDeviceSchema }])],
  controllers: [DevicesController],
  providers: [DevicesService],
  exports: [DevicesService, MongooseModule],
})
export class MobileDevicesModule {}
