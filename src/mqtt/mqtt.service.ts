import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, MqttClient } from 'mqtt';
import { DevicesService } from '../devices/devices.service';
import { PushService } from '../push/push.service';

interface MqttPayload {
  macAddress?: string;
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
    private readonly pushService: PushService,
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
      this.client?.subscribe('device/+/events');
    });

    this.client.on('message', (topic, message) => {
      this.handleMessage(topic.toString(), message.toString()).catch((error) => {
        this.logger.error('Failed to handle MQTT message', error as Error);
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

    const match = topic.match(/^device\/([^/]+)\/events$/);
    const macAddress = payload.macAddress || match?.[1];

    if (!macAddress) {
      return;
    }

    const found = await this.devicesService.findNotificationByMacAddress(macAddress);
    if (!found) {
      this.logger.warn(`Unknown macAddress: ${macAddress}`);
      return;
    }

    if (!found.notification.pushToken) {
      this.logger.warn(`No push token for macAddress ${macAddress}`);
      return;
    }

    await this.pushService.sendPush(found.notification.pushToken, {
      title: payload.title || 'Device Event',
      body: payload.body || 'New device event received',
      data: payload.data,
    });
  }
}
