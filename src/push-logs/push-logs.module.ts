import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PushLog, PushLogSchema } from './push-log.schema';
import { PushLogsService } from './push-logs.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: PushLog.name, schema: PushLogSchema }])],
  providers: [PushLogsService],
  exports: [PushLogsService],
})
export class PushLogsModule {}
