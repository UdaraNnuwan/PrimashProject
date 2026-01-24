import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, MqttClient } from 'mqtt';
import { DevicesService } from '../mobile-devices/devices.service';
import { NodeDevicesService } from '../node-devices/node-devices.service';
import { PushService } from '../push/push.service';
import { CreatePushLogEntry, PushLogsService } from '../push-logs/push-logs.service';

interface MqttPayload {
  nodeDeviceId?: string | number;
  title?: string;
  body?: string;
  data?: Record<string, string>;
}

@Injectable()
export class MqttService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MqttService.name);
  private client?: MqttClient;

  constructor(
    private readonly config: ConfigService,
    private readonly devicesService: DevicesService,
    private readonly nodeDevicesService: NodeDevicesService,
    private readonly pushService: PushService,
    private readonly pushLogsService: PushLogsService,
  ) {}

  onModuleInit() {
    const url = this.config.get<string>('MQTT_URL');
    if (!url) {
      this.logger.warn('MQTT_URL is not set; MQTT integration disabled.');
      return;
    }

    const username = this.config.get<string>('MQTT_USERNAME');
    const password = this.config.get<string>('MQTT_PASSWORD');
    const rejectUnauthorized = this.config.get<string>('MQTT_REJECT_UNAUTHORIZED') !== 'false';

    this.client = connect(url, {
      username: username || undefined,
      password: password || undefined,
      rejectUnauthorized,
    });

    this.client.on('connect', () => {
      this.logger.log('Connected to MQTT broker');
      this.client?.subscribe('/node/device/push');
    });

    this.client.on('message', (topic, message) => {
      console.log('MQTT message received on topic:', message.toString());
      this.handleMessage(topic.toString(), message.toString()).catch((error) => {
        const messageText = error instanceof Error ? error.message : String(error);
        const stack = error instanceof Error ? error.stack : undefined;
        this.logger.error(`Failed to handle MQTT message: ${messageText}`, stack);
      });
    });

    this.client.on('error', (error) => {
      this.logger.error('MQTT error', error as Error);
    });
  }

  onModuleDestroy() {
    this.client?.end(true);
  }

  private async handleMessage(topic: string, payloadRaw: string) {
    let payload: MqttPayload;
    try {
      payload = JSON.parse(payloadRaw) as MqttPayload;
    } catch {
      this.logger.warn('Invalid JSON payload received');
      return;
    }

    const nodeDeviceId =
      payload.nodeDeviceId === undefined || payload.nodeDeviceId === null
        ? undefined
        : String(payload.nodeDeviceId);

    if (!nodeDeviceId) {
      return;
    }

    const userIds = await this.nodeDevicesService.getUserIdsForNodeDevice(nodeDeviceId);
    if (userIds.length === 0) {
      this.logger.warn(`No users linked to nodeDeviceId ${nodeDeviceId}`);
      return;
    }

    const devicesByUser = await Promise.all(
      userIds.map(async (userId) => ({
        userId,
        device: await this.devicesService.listByUser(userId),
      })),
    );
    const pushTargets = devicesByUser.flatMap(({ userId, device }) =>
      (device?.notification ?? [])
        .filter((entry) => entry.pushToken)
        .map((entry) => ({
          userId,
          macAddress: entry.macAddress,
          pushToken: entry.pushToken as string,
        })),
    );

    if (pushTargets.length === 0) {
      this.logger.warn(`No mobile device notifications for nodeDeviceId ${nodeDeviceId}`);
      return;
    }

    pushTargets.forEach((target) => {
      this.logger.log(`Push token for user ${target.userId}: ${target.pushToken}`);
    });

    const messagePayload = {
      title: payload.title || 'Device Event',
      body: `${nodeDeviceId}-${payload.body}` || 'New device event received',
      data: payload.nodeDeviceId ? { nodeDeviceId: String(payload.nodeDeviceId) } : undefined,
    };

    let response: any;
    try {
      response = await this.pushService.sendMulticast(
        pushTargets.map((target) => target.pushToken),
        messagePayload,
      );
    } catch (error) {
      response = (error as any)?.response;
      await this.logPushResults(pushTargets, messagePayload, nodeDeviceId, response, error);
      throw error;
    }

    await this.logPushResults(pushTargets, messagePayload, nodeDeviceId, response);
  }

  private async logPushResults(
    pushTargets: { userId: any; macAddress: string; pushToken: string }[],
    messagePayload: { title: string; body: string; data?: Record<string, string> },
    nodeDeviceId: string,
    response?: { responses?: { success: boolean; error?: { code?: string; message?: string } }[] },
    error?: unknown,
  ) {
    const responses = response?.responses ?? [];
    const logs: CreatePushLogEntry[] = pushTargets.map((target, idx) => {
      const entry = responses[idx];
      const status: CreatePushLogEntry['status'] = entry
        ? entry.success
          ? 'success'
          : 'failure'
        : 'skipped';
      const errorCode = entry?.error?.code;
      const errorMessage = entry?.error?.message || (error ? String(error) : undefined);
      return {
        userId: target.userId,
        mobileUuid: target.macAddress,
        pushToken: target.pushToken,
        status,
        message: messagePayload,
        nodeDeviceId,
        errorCode,
        errorMessage,
      };
    });

    await this.pushLogsService.createMany(logs);
  }
}
