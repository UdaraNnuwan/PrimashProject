import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MobileDevice, MobileDeviceSchema } from '../mobile-devices/device.schema';
import { NodeDevice, NodeDeviceSchema } from './node-device.schema';
import { NodeDevicesController } from './node-devices.controller';
import { NodeDevicesService } from './node-devices.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: NodeDevice.name, schema: NodeDeviceSchema },
      { name: MobileDevice.name, schema: MobileDeviceSchema },
    ]),
  ],
  controllers: [NodeDevicesController],
  providers: [NodeDevicesService],
  exports: [NodeDevicesService],
})
export class NodeDevicesModule {}
