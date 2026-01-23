import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateNodeDeviceDto } from './dto/create-node-device.dto';
import { NodeDevicesService } from './node-devices.service';

@Controller('node-devices')
export class NodeDevicesController {
  constructor(private readonly nodeDevicesService: NodeDevicesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Req() req: Request, @Body() dto: CreateNodeDeviceDto) {
    const nodeDevice = await this.nodeDevicesService.createNodeDevice(dto);
    return {
      _id: nodeDevice.id,
      userIds: nodeDevice.userIds,
      nodeDeviceId: nodeDevice.nodeDeviceId,
      createdAt: nodeDevice.createdAt,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  async list(@Req() req: Request) {
    const userId = (req.user as { userId: string }).userId;
    const nodeDevices = await this.nodeDevicesService.listByUser(userId);
    return nodeDevices.map((device) => ({
      _id: device.id,
      userIds: device.userIds,
      nodeDeviceId: device.nodeDeviceId,
      createdAt: device.createdAt,
    }));
  }
}
