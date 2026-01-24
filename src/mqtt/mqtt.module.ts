import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MobileDevicesModule } from '../mobile-devices/devices.module';
import { NodeDevicesModule } from '../node-devices/node-devices.module';
import { PushModule } from '../push/push.module';
import { PushLogsModule } from '../push-logs/push-logs.module';
import { MqttService } from './mqtt.service';

@Module({
  imports: [ConfigModule, MobileDevicesModule, NodeDevicesModule, PushModule, PushLogsModule],
  providers: [MqttService],
})
export class MqttModule {}
