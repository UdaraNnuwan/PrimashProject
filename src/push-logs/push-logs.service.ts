import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PushLog, PushLogDocument, PushStatus } from './push-log.schema';

export interface CreatePushLogEntry {
  userId: Types.ObjectId | string;
  mobileUuid: string;
  pushToken: string;
  status: PushStatus;
  message?: { title: string; body: string; data?: Record<string, string> };
  nodeDeviceId?: string;
  errorCode?: string;
  errorMessage?: string;
}

@Injectable()
export class PushLogsService {
  constructor(@InjectModel(PushLog.name) private readonly pushLogModel: Model<PushLogDocument>) {}

  async createMany(entries: CreatePushLogEntry[]): Promise<void> {
    if (entries.length === 0) {
      return;
    }

    const docs = entries.map((entry) => ({
      ...entry,
      userId: typeof entry.userId === 'string' ? new Types.ObjectId(entry.userId) : entry.userId,
    }));

    await this.pushLogModel.insertMany(docs, { ordered: false });
  }
}
