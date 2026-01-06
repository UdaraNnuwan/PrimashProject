import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type UserDocument = User & Document;

@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  passwordHash!: string;

  @Prop({ required: false })
  refreshTokenHash?: string;

  @Prop({ required: false })
  refreshTokenExpiresAt?: Date;

  @Prop()
  createdAt!: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
