import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { MobileDevicesModule } from './mobile-devices/devices.module';
import { NodeDevicesModule } from './node-devices/node-devices.module';
import { MqttModule } from './mqtt/mqtt.module';
import { PushModule } from './push/push.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('MONGODB_URI'),
      }),
    }),
    AuthModule,
    UsersModule,
    MobileDevicesModule,
    NodeDevicesModule,
    PushModule,
    MqttModule,
  ],
})
export class AppModule {}
