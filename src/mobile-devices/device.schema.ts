import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { User } from '../users/user.schema';

export type MobileDeviceDocument = MobileDevice & Document;

@Schema({ collection: 'mobileDevices', timestamps: { createdAt: true, updatedAt: false } })
export class MobileDevice {
  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true, unique: true })
  userId!: Types.ObjectId;

  @Prop({
    type: [
      {
        macAddress: { type: String, required: true, lowercase: true, trim: true },
        pushToken: { type: String, required: false },
      },
    ],
    default: [],
  })
  notification!: { macAddress: string; pushToken?: string }[];

  @Prop()
  createdAt!: Date;
}

export const MobileDeviceSchema = SchemaFactory.createForClass(MobileDevice);
