import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { MobileDevice, MobileDeviceDocument } from '../mobile-devices/device.schema';
import { CreateNodeDeviceDto } from './dto/create-node-device.dto';
import { NodeDevice, NodeDeviceDocument } from './node-device.schema';

export interface LinkedNotification {
  macAddress: string;
  pushToken?: string;
}

@Injectable()
export class NodeDevicesService {
  constructor(
    @InjectModel(NodeDevice.name) private readonly nodeDeviceModel: Model<NodeDeviceDocument>,
    @InjectModel(MobileDevice.name) private readonly mobileDeviceModel: Model<MobileDeviceDocument>,
  ) {}

  async createNodeDevice(dto: CreateNodeDeviceDto): Promise<NodeDeviceDocument> {
    const inputIds = dto.userIds
      ? Array.isArray(dto.userIds)
        ? dto.userIds
        : [dto.userIds]
      : dto.userId
        ? [dto.userId]
        : [];
    const normalizedUserIds = [...new Set(inputIds.map((id) => id.toString()))];

    const existing = await this.nodeDeviceModel.findOne({ nodeDeviceId: dto.nodeDeviceId }).exec();
    if (existing) {
      await this.nodeDeviceModel
        .updateOne(
          { _id: existing._id },
          { $addToSet: { userIds: { $each: normalizedUserIds } } },
        )
        .exec();
      return (await this.nodeDeviceModel.findById(existing._id).exec()) as NodeDeviceDocument;
    }

    const created = new this.nodeDeviceModel({
      userIds: normalizedUserIds,
      nodeDeviceId: dto.nodeDeviceId,
    });

    try {
      return await created.save();
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('nodeDeviceId already registered');
      }
      throw error;
    }
  }

  async getLinkedNotifications(nodeDeviceId: string): Promise<LinkedNotification[]> {
    const nodeDevice = await this.nodeDeviceModel.findOne({ nodeDeviceId }).exec();
    if (!nodeDevice) {
      return [];
    }

    const devices = await this.mobileDeviceModel.find({ userId: { $in: nodeDevice.userIds } }).exec();
    if (devices.length === 0) {
      return [];
    }

    const combined = devices.flatMap((device) => device.notification);
    const seen = new Set<string>();
    const deduped: LinkedNotification[] = [];
    for (const entry of combined) {
      const key = `${entry.macAddress}:${entry.pushToken || ''}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(entry);
      }
    }
    return deduped;
  }

  async listByUser(userId: Types.ObjectId | string): Promise<NodeDeviceDocument[]> {
    return this.nodeDeviceModel.find({ userIds: userId }).exec();
  }

  async listAll(): Promise<NodeDeviceDocument[]> {
    return this.nodeDeviceModel.find({}).exec();
  }

  async getUserIdsForNodeDevice(nodeDeviceId: string): Promise<Types.ObjectId[]> {
    const nodeDevice = await this.nodeDeviceModel.findOne({ nodeDeviceId }).exec();
    if (!nodeDevice) {
      return [];
    }
    return nodeDevice.userIds ?? [];
  }
}
