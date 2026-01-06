import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { User } from '../users/user.schema';

export type NodeDeviceDocument = NodeDevice & Document;

@Schema({ collection: 'nodeDevices', timestamps: { createdAt: true, updatedAt: false } })
export class NodeDevice {
  @Prop({ type: Types.ObjectId, ref: User.name, required: true, index: true })
  userId!: Types.ObjectId;

  @Prop({ required: true, unique: true, trim: true })
  nodeDeviceId!: string;

  @Prop({ type: [String], default: [] })
  macAddresses!: string[];

  @Prop()
  createdAt!: Date;
}

export const NodeDeviceSchema = SchemaFactory.createForClass(NodeDevice);
