import { Body, Controller, Get, Post, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateDeviceDto } from './dto/create-device.dto';
import { DevicesService } from './devices.service';

@Controller('devices')
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Req() req: Request, @Body() dto: CreateDeviceDto) {
    const authUserId = (req.user as { userId: string }).userId;
    if (dto.userId !== authUserId) {
      throw new ForbiddenException('userId does not match authenticated user');
    }
    const device = await this.devicesService.addNotification(dto);
    return {
      _id: device.id,
      userId: device.userId,
      notification: device.notification,
      createdAt: device.createdAt,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  async list(@Req() req: Request) {
    const userId = (req.user as { userId: string }).userId;
    const device = await this.devicesService.listByUser(userId);
    if (!device) {
      return [];
    }
    return {
      _id: device.id,
      userId: device.userId,
      notification: device.notification,
      createdAt: device.createdAt,
    };
  }
}
