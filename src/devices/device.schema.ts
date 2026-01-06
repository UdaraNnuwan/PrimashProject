import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { User } from '../users/user.schema';

export type DeviceDocument = Device & Document;

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Device {
  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, unique: true, trim: true })
  deviceId!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  macAddress!: string;

  @Prop({ required: false })
  pushToken?: string;

  @Prop()
  createdAt!: Date;
}

export const DeviceSchema = SchemaFactory.createForClass(Device);
