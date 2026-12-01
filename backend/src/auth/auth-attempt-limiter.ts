import { Injectable } from '@nestjs/common';
import type { Request } from 'express';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_CREDENTIAL_FAILURES = 5;
const MAX_GOOGLE_ATTEMPTS = 5;
const MAX_TRACKED_KEYS = 10_000;

@Injectable()
export class AuthAttemptLimiter {
  private readonly credentialFailures = new Map<string, number[]>();
  private readonly googleAttempts = new Map<string, number[]>();
  private nextCleanupAt = 0;

  getCredentialRetryAfter(ip: string, email: string): number {
    const key = this.credentialKey(ip, email);
    const attempts = this.activeAttempts(this.credentialFailures, key);
    return this.retryAfter(attempts, MAX_CREDENTIAL_FAILURES);
  }

  recordCredentialFailure(ip: string, email: string): void {
    const key = this.credentialKey(ip, email);
    const attempts = this.activeAttempts(this.credentialFailures, key);
    attempts.push(Date.now());
    this.credentialFailures.set(key, attempts);
    this.cleanupIfNeeded();
  }

  clearCredentialFailures(ip: string, email: string): void {
    this.credentialFailures.delete(this.credentialKey(ip, email));
  }

  consumeGoogleAttempt(ip: string, flow: 'start' | 'callback'): number {
    const key = `${flow}:${ip}`;
    const attempts = this.activeAttempts(this.googleAttempts, key);
    const retryAfter = this.retryAfter(attempts, MAX_GOOGLE_ATTEMPTS);
    if (retryAfter > 0) return retryAfter;

    attempts.push(Date.now());
    this.googleAttempts.set(key, attempts);
    this.cleanupIfNeeded();
    return 0;
  }

  clearGoogleAttempts(ip: string, flow: 'start' | 'callback'): void {
    this.googleAttempts.delete(`${flow}:${ip}`);
  }

  private credentialKey(ip: string, email: string): string {
    return `${ip}:${email.trim().toLowerCase()}`;
  }

  private activeAttempts(
    attemptsByKey: Map<string, number[]>,
    key: string,
  ): number[] {
    const cutoff = Date.now() - WINDOW_MS;
    const attempts = (attemptsByKey.get(key) ?? []).filter(
      (attempt) => attempt > cutoff,
    );
    if (attempts.length > 0) {
      attemptsByKey.set(key, attempts);
    } else {
      attemptsByKey.delete(key);
    }
    return attempts;
  }

  private retryAfter(attempts: number[], limit: number): number {
    if (attempts.length < limit) return 0;
    return Math.max(
      1,
      Math.ceil((attempts[0] + WINDOW_MS - Date.now()) / 1000),
    );
  }

  private cleanupIfNeeded(): void {
    const now = Date.now();
    const totalKeys = this.credentialFailures.size + this.googleAttempts.size;
    if (now < this.nextCleanupAt && totalKeys < MAX_TRACKED_KEYS) return;

    this.prune(this.credentialFailures, now);
    this.prune(this.googleAttempts, now);
    this.nextCleanupAt = now + 60_000;
  }

  private prune(attemptsByKey: Map<string, number[]>, now: number): void {
    const cutoff = now - WINDOW_MS;
    for (const [key, attempts] of attemptsByKey) {
      const active = attempts.filter((attempt) => attempt > cutoff);
      if (active.length === 0) {
        attemptsByKey.delete(key);
      } else {
        attemptsByKey.set(key, active);
      }
    }

    while (attemptsByKey.size > MAX_TRACKED_KEYS) {
      const oldestKey = attemptsByKey.keys().next().value;
      if (oldestKey === undefined) break;
      attemptsByKey.delete(oldestKey);
    }
  }
}

export function getClientIp(request: Request): string {
  const realIp = request.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
  return request.ip || request.socket.remoteAddress || 'unknown';
}
