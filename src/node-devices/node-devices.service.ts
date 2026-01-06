import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { MobileDevice, MobileDeviceDocument } from '../mobile-devices/device.schema';
import { CreateNodeDeviceDto } from './dto/create-node-device.dto';
import { LinkNodeDeviceDto } from './dto/link-node-device.dto';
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
    const existing = await this.nodeDeviceModel.findOne({ nodeDeviceId: dto.nodeDeviceId }).exec();
    if (existing) {
      throw new ConflictException('nodeDeviceId already registered');
    }

    const created = new this.nodeDeviceModel({
      userId: dto.userId,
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

  async linkNodeToMobile(dto: LinkNodeDeviceDto): Promise<void> {
    const nodeDevice = await this.nodeDeviceModel.findOne({ nodeDeviceId: dto.nodeDeviceId }).exec();
    if (!nodeDevice) {
      throw new NotFoundException('Node device not found');
    }

    if (nodeDevice.userId.toString() !== dto.userId) {
      throw new ConflictException('Node device belongs to another user');
    }

    const normalizedMac = dto.macAddress.toLowerCase();
    const mobile = await this.mobileDeviceModel
      .findOne({ userId: dto.userId, 'notification.macAddress': normalizedMac })
      .exec();

    if (!mobile) {
      throw new NotFoundException('Mobile device not found');
    }

    await this.nodeDeviceModel
      .updateOne({ _id: nodeDevice._id }, { $addToSet: { macAddresses: normalizedMac } })
      .exec();
  }

  async getLinkedNotifications(nodeDeviceId: string): Promise<LinkedNotification[]> {
    const nodeDevice = await this.nodeDeviceModel.findOne({ nodeDeviceId }).exec();
    if (!nodeDevice) {
      return [];
    }

    const device = await this.mobileDeviceModel.findOne({ userId: nodeDevice.userId }).exec();
    if (!device) {
      return [];
    }

    const allowedMacs = new Set(nodeDevice.macAddresses.map((mac) => mac.toLowerCase()));
    return device.notification.filter((entry) => allowedMacs.has(entry.macAddress));
  }

  async listByUser(userId: Types.ObjectId | string): Promise<NodeDeviceDocument[]> {
    return this.nodeDeviceModel.find({ userId }).exec();
  }
}
