import { Body, Controller, Get, Post, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateNodeDeviceDto } from './dto/create-node-device.dto';
import { LinkNodeDeviceDto } from './dto/link-node-device.dto';
import { NodeDevicesService } from './node-devices.service';

@Controller('node-devices')
export class NodeDevicesController {
  constructor(private readonly nodeDevicesService: NodeDevicesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Req() req: Request, @Body() dto: CreateNodeDeviceDto) {
    const authUserId = (req.user as { userId: string }).userId;
    if (dto.userId !== authUserId) {
      throw new ForbiddenException('userId does not match authenticated user');
    }
    const nodeDevice = await this.nodeDevicesService.createNodeDevice(dto);
    return {
      _id: nodeDevice.id,
      userId: nodeDevice.userId,
      nodeDeviceId: nodeDevice.nodeDeviceId,
      createdAt: nodeDevice.createdAt,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('link')
  async link(@Req() req: Request, @Body() dto: LinkNodeDeviceDto) {
    const authUserId = (req.user as { userId: string }).userId;
    if (dto.userId !== authUserId) {
      throw new ForbiddenException('userId does not match authenticated user');
    }
    await this.nodeDevicesService.linkNodeToMobile(dto);
    return { success: true };
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  async list(@Req() req: Request) {
    const userId = (req.user as { userId: string }).userId;
    const nodeDevices = await this.nodeDevicesService.listByUser(userId);
    return nodeDevices.map((device) => ({
      _id: device.id,
      userId: device.userId,
      nodeDeviceId: device.nodeDeviceId,
      createdAt: device.createdAt,
    }));
  }
}
