import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model, Types } from 'mongoose';
import { Device, DeviceDocument } from './device.schema';
import { CreateDeviceDto } from './dto/create-device.dto';

@Injectable()
export class DevicesService {
  constructor(@InjectModel(Device.name) private readonly deviceModel: Model<DeviceDocument>) {}

  async createForUser(
    userId: Types.ObjectId | string,
    dto: CreateDeviceDto,
    session?: ClientSession,
  ): Promise<DeviceDocument> {
    const normalizedMac = dto.macAddress.toLowerCase();

    const existing = await this.deviceModel
      .findOne({
        $or: [{ }, { macAddress: normalizedMac }],
      })
      .session(session ?? null);

    if (existing) {
      throw new ConflictException('Device ID or MAC address already exists');
    }

    const created = new this.deviceModel({
      userId,
      macAddress: normalizedMac,
      pushToken: dto.pushToken,
    });

    try {
      return await created.save({ session: session ?? undefined });
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('Device ID or MAC address already exists');
      }
      throw error;
    }
  }

  async listByUser(userId: Types.ObjectId | string): Promise<DeviceDocument[]> {
    return this.deviceModel.find({ userId }).exec();
  }

  async findByDeviceId(deviceId: string): Promise<DeviceDocument | null> {
    return this.deviceModel.findOne({ deviceId }).exec();
  }
}
