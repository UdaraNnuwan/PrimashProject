import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Device, DeviceDocument } from './device.schema';
import { CreateDeviceDto } from './dto/create-device.dto';

@Injectable()
export class DevicesService {
  constructor(@InjectModel(Device.name) private readonly deviceModel: Model<DeviceDocument>) {}

  async addNotification(userId: Types.ObjectId | string, dto: CreateDeviceDto): Promise<DeviceDocument> {
    const normalizedMac = dto.macAddress.toLowerCase();
    const usedByOtherUser = await this.deviceModel.findOne({
      userId: { $ne: userId },
      'notification.macAddress': normalizedMac,
    });
    if (usedByOtherUser) {
      throw new ConflictException('MAC address already registered to another user');
    }

    const existing = await this.deviceModel.findOne({
      userId,
      'notification.macAddress': normalizedMac,
    });

    if (existing) {
      await this.deviceModel
        .updateOne(
          { userId, 'notification.macAddress': normalizedMac },
          { $set: { 'notification.$.pushToken': dto.pushToken } },
        )
        .exec();
    } else {
      await this.deviceModel
        .findOneAndUpdate(
          { userId },
          {
            $addToSet: {
              notification: { macAddress: normalizedMac, pushToken: dto.pushToken },
            },
          },
          { new: true, upsert: true, setDefaultsOnInsert: true },
        )
        .exec();
    }

    const updated = await this.deviceModel.findOne({ userId }).exec();
    return updated as DeviceDocument;
  }

  async removeNotification(userId: Types.ObjectId | string, macAddress: string): Promise<void> {
    const normalizedMac = macAddress.toLowerCase();
    await this.deviceModel
      .updateOne({ userId }, { $pull: { notification: { macAddress: normalizedMac } } })
      .exec();
  }

  async listByUser(userId: Types.ObjectId | string): Promise<DeviceDocument | null> {
    return this.deviceModel.findOne({ userId }).exec();
  }

  async findNotificationByMacAddress(
    macAddress: string,
  ): Promise<{ device: DeviceDocument; notification: { macAddress: string; pushToken?: string } } | null> {
    const normalizedMac = macAddress.toLowerCase();
    const device = await this.deviceModel.findOne({ 'notification.macAddress': normalizedMac }).exec();
    if (!device) {
      return null;
    }
    const notification = device.notification.find((item) => item.macAddress === normalizedMac);
    if (!notification) {
      return null;
    }
    return { device, notification };
  }
}
