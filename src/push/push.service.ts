import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private initialized = false;

  constructor(private readonly config: ConfigService) {
    this.initialize();
  }

  private initialize() {
    if (this.initialized) {
      return;
    }

    const json = this.config.get<string>('FCM_SERVICE_ACCOUNT_JSON');
    if (!json) {
      this.logger.warn('FCM_SERVICE_ACCOUNT_JSON is not set; push notifications disabled.');
      return;
    }

    try {
      const raw = JSON.parse(json) as Record<string, string>;
      if (!raw.private_key || !raw.client_email || !raw.project_id) {
        this.logger.warn('FCM service account JSON is missing required fields; push notifications disabled.');
        return;
      }
      const serviceAccount: admin.ServiceAccount = {
        projectId: raw.project_id,
        clientEmail: raw.client_email,
        privateKey: raw.private_key,
      };
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
      this.initialized = true;
    } catch (error) {
      this.logger.warn('Invalid FCM_SERVICE_ACCOUNT_JSON; push notifications disabled.');
      this.logger.debug(error);
    }
  }

  async sendPush(token: string, payload: { title: string; body: string; data?: Record<string, string> }) {
    if (!this.initialized) {
      return;
    }

    await admin.messaging().send({
      token,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: payload.data,
    });
  }
}
