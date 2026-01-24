import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { User } from '../users/user.schema';

export type PushLogDocument = PushLog & Document;

export type PushStatus = 'success' | 'failure' | 'skipped';

@Schema({ collection: 'pushLogs', timestamps: { createdAt: true, updatedAt: false } })
export class PushLog {
  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  mobileUuid!: string;

  @Prop({ required: true, trim: true })
  pushToken!: string;

  @Prop({ required: true, trim: true })
  status!: PushStatus;

  @Prop()
  errorCode?: string;

  @Prop()
  errorMessage?: string;

  @Prop({ type: Object })
  message?: { title: string; body: string; data?: Record<string, string> };

  @Prop()
  nodeDeviceId?: string;

  @Prop()
  createdAt!: Date;
}

export const PushLogSchema = SchemaFactory.createForClass(PushLog);
