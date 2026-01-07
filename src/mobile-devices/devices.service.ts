import { ConflictException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateDeviceDto } from './dto/create-device.dto';
import { MobileDevice, MobileDeviceDocument } from './device.schema';

@Injectable()
export class DevicesService implements OnModuleInit {
  private readonly logger = new Logger(DevicesService.name);

  constructor(@InjectModel(MobileDevice.name) private readonly deviceModel: Model<MobileDeviceDocument>) {}

  async onModuleInit() {
    try {
      await this.deviceModel.collection.dropIndex('macAddress_1');
      this.logger.log('Dropped legacy macAddress_1 index on mobileDevices');
    } catch (error: any) {
      const message = typeof error?.message === 'string' ? error.message : '';
      if (error?.codeName === 'IndexNotFound' || message.includes('index not found')) {
        return;
      }
      this.logger.warn('Failed to drop legacy macAddress_1 index on mobileDevices');
    }
  }

  async addNotification(dto: CreateDeviceDto): Promise<MobileDeviceDocument> {
    const normalizedMac = dto.macAddress.toLowerCase();

    const usedByOtherUser = await this.deviceModel.findOne({
      userId: { $ne: dto.userId },
      'notification.macAddress': normalizedMac,
    });

    if (usedByOtherUser) {
      throw new ConflictException('MAC address already registered to another user');
    }

    const existing = await this.deviceModel.findOne({
      userId: dto.userId,
      'notification.macAddress': normalizedMac,
    });

    if (existing) {
      await this.deviceModel
        .updateOne(
          { userId: dto.userId, 'notification.macAddress': normalizedMac },
          { $set: { 'notification.$.pushToken': dto.pushToken } },
        )
        .exec();
    } else {
      await this.deviceModel
        .findOneAndUpdate(
          { userId: dto.userId },
          {
            $addToSet: { notification: { macAddress: normalizedMac, pushToken: dto.pushToken } },
          },
          { new: true, upsert: true, setDefaultsOnInsert: true },
        )
        .exec();
    }

    const updated = await this.deviceModel.findOne({ userId: dto.userId }).exec();
    return updated as MobileDeviceDocument;
  }

  async removeNotification(userId: Types.ObjectId | string, macAddress: string): Promise<void> {
    const normalizedMac = macAddress.toLowerCase();
    await this.deviceModel
      .updateOne({ userId }, { $pull: { notification: { macAddress: normalizedMac } } })
      .exec();
  }

  async listByUser(userId: Types.ObjectId | string): Promise<MobileDeviceDocument | null> {
    return this.deviceModel.findOne({ userId }).exec();
  }

  async findNotification(userId: Types.ObjectId | string, macAddress: string) {
    const normalizedMac = macAddress.toLowerCase();
    const device = await this.deviceModel.findOne({ userId, 'notification.macAddress': normalizedMac }).exec();
    if (!device) {
      return null;
    }
    const notification = device.notification.find((item) => item.macAddress === normalizedMac);
    return notification || null;
  }
}
