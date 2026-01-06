import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NodeDevicesModule } from '../node-devices/node-devices.module';
import { PushModule } from '../push/push.module';
import { MqttService } from './mqtt.service';

@Module({
  imports: [ConfigModule, NodeDevicesModule, PushModule],
  providers: [MqttService],
})
export class MqttModule {}
