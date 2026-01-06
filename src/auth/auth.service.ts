import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Connection } from 'mongoose';
import { randomBytes, createHash } from 'crypto';
import { DevicesService } from '../mobile-devices/devices.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { LogoutDto } from './dto/logout.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly devicesService: DevicesService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.usersService.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const useTransactions = this.config.get<string>('MONGO_USE_TRANSACTIONS') === 'true';

    if (!useTransactions) {
      const user = await this.usersService.create(dto.email, passwordHash);
      return {
        user: { _id: user.id, email: user.email, createdAt: user.createdAt },
      };
    }

    const session = await this.connection.startSession();
    session.startTransaction();

    try {
      const user = await this.usersService.create(dto.email, passwordHash, session);
      await session.commitTransaction();
      return {
        user: { _id: user.id, email: user.email, createdAt: user.createdAt },
      };
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = { sub: user.id, email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    const refreshToken = this.generateRefreshToken();
    const refreshTokenHash = this.hashToken(refreshToken);
    const refreshTokenExpiresAt = this.getRefreshExpiry();

    await this.usersService.updateRefreshToken(user.id, refreshTokenHash, refreshTokenExpiresAt);

    return { accessToken, refreshToken, userId: user.id };
  }

  async refresh(dto: RefreshDto) {
    const user = await this.usersService.findById(dto.userId);
    if (!user.refreshTokenHash || !user.refreshTokenExpiresAt) {
      throw new UnauthorizedException('Refresh token not set');
    }

    if (user.refreshTokenExpiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    const incomingHash = this.hashToken(dto.refreshToken);
    if (incomingHash !== user.refreshTokenHash) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const payload = { sub: user.id, email: user.email };
    const accessToken = await this.jwtService.signAsync(payload);
    const newRefreshToken = this.generateRefreshToken();
    const newRefreshTokenHash = this.hashToken(newRefreshToken);
    const newRefreshTokenExpiresAt = this.getRefreshExpiry();

    await this.usersService.updateRefreshToken(user.id, newRefreshTokenHash, newRefreshTokenExpiresAt);

    return { accessToken, refreshToken: newRefreshToken, userId: user.id };
  }

  async logout(userId: string, dto: LogoutDto) {
    await this.devicesService.removeNotification(userId, dto.macAddress);
    return { success: true };
  }

  private generateRefreshToken(): string {
    return randomBytes(48).toString('hex');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private getRefreshExpiry(): Date {
    const ttlDaysRaw = this.config.get<string>('REFRESH_TOKEN_TTL_DAYS');
    const ttlDays = ttlDaysRaw ? Number(ttlDaysRaw) : 7;
    const ttlMs = Number.isFinite(ttlDays) && ttlDays > 0 ? ttlDays * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    return new Date(Date.now() + ttlMs);
  }
}
