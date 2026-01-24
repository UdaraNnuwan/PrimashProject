import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import * as fs from 'fs';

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

    let json = this.config.get<string>('FCM_SERVICE_ACCOUNT_JSON') || '';
    const jsonPath = this.config.get<string>('FCM_SERVICE_ACCOUNT_PATH') || '';

    if (!json && jsonPath) {
      if (!fs.existsSync(jsonPath)) {
        this.logger.warn('FCM service account file not found at FCM_SERVICE_ACCOUNT_PATH.');
        return;
      }
      json = fs.readFileSync(jsonPath, 'utf8');
    }

    if (json && !json.trim().startsWith('{') && fs.existsSync(json)) {
      json = fs.readFileSync(json, 'utf8');
    }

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
      this.logger.log('FCM service account initialized.');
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

  async sendMulticast(
    tokens: string[],
    payload: { title: string; body: string; data?: Record<string, string> },
  ) {
    if (!this.initialized) {
      console.log('Push service not initialized');
      return;
    }

    if (tokens.length === 0) {
      console.log('Push token length is zero');
      return;
    }

    const response = await admin.messaging().sendEachForMulticast({
      tokens,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: payload.data,
    });

    this.logger.log(
      `FCM multicast complete. success=${response.successCount} failure=${response.failureCount}`,
    );

    if (response.failureCount > 0) {
      const failedTokens = response.responses.flatMap((resp, idx) =>
        resp.success ? [] : [tokens[idx]],
      );
      const failedErrors = response.responses.flatMap((resp, idx) =>
        resp.success ? [] : [{ token: tokens[idx], error: resp.error }],
      );
      if (failedTokens.length > 0) {
        this.logger.warn(`FCM multicast failures for tokens: ${failedTokens.join(', ')}`);
      }
      if (failedErrors.length > 0) {
        const reasons = failedErrors
          .map((entry) => {
            const err = entry.error as { code?: string; message?: string } | undefined;
            const code = err?.code ? ` (${err.code})` : '';
            const message = err?.message ? `: ${err.message}` : '';
            return `${entry.token}${code}${message}`;
          })
          .join(' | ');
        this.logger.warn(`FCM multicast failure reasons: ${reasons}`);
      }
      const error = new Error(`FCM multicast failures: ${response.failureCount}`);
      (error as any).response = response;
      (error as any).failedTokens = failedTokens;
      (error as any).failedErrors = failedErrors;
      throw error;
    }

    return response;
  }
}
