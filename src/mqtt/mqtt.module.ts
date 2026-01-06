import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DevicesModule } from '../devices/devices.module';
import { PushModule } from '../push/push.module';
import { MqttService } from './mqtt.service';

@Module({
  imports: [ConfigModule, DevicesModule, PushModule],
  providers: [MqttService],
})
export class MqttModule {}
