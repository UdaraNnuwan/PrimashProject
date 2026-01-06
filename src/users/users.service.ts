import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { User, UserDocument } from './user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {}

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email: email.toLowerCase() }).exec();
  }

  async findById(id: Types.ObjectId | string): Promise<UserDocument> {
    const user = await this.userModel.findById(id).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async create(email: string, passwordHash: string, session?: ClientSession): Promise<UserDocument> {
    const created = new this.userModel({ email: email.toLowerCase(), passwordHash });
    try {
      return await created.save({ session: session ?? undefined });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('Email already registered');
      }
      throw error;
    }
  }

  async updateRefreshToken(
    userId: Types.ObjectId | string,
    refreshTokenHash: string,
    refreshTokenExpiresAt: Date,
  ): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, {
        refreshTokenHash,
        refreshTokenExpiresAt,
      })
      .exec();
  }

  async clearRefreshToken(userId: Types.ObjectId | string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(userId, {
        $unset: { refreshTokenHash: '', refreshTokenExpiresAt: '' },
      })
      .exec();
  }
}
