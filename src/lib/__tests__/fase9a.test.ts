import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createSessionToken,
  isTokenVersionMatch,
  verifySessionToken,
} from '@/lib/auth';
import {
  generateResetToken,
  generateTemporaryPassword,
  hashResetToken,
  isResetTokenValid,
} from '@/lib/password-reset';
import {
  checkRateLimit,
  clearInMemoryRateLimitBuckets,
} from '@/lib/rate-limit';
import {
  buildSurveyConfirmationWaMessage,
  findConflictingSlots,
  isSurveySlotConflicting,
} from '@/lib/survey-slots';

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  clearInMemoryRateLimitBuckets();
  vi.restoreAllMocks();
});

describe('Fase 9A — Password Reset Token Hashing & Expiry', () => {
  it('menghasilkan SHA-256 hash 64 karakter yang tidak sama dengan token plaintext', () => {
    const { rawToken, tokenHash, expiresAt } = generateResetToken();

    expect(rawToken).toHaveLength(64);
    expect(tokenHash).toHaveLength(64);
    expect(tokenHash).not.toBe(rawToken);
    expect(hashResetToken(rawToken)).toBe(tokenHash);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now() + 50 * 60 * 1000);
  });

  it('menolak token kedaluwarsa atau sudah dipakai (usedAt != null)', () => {
    const now = new Date('2026-12-17T06:00:00.000Z');
    const valid = {
      expiresAt: new Date('2026-12-17T07:00:00.000Z'),
      usedAt: null,
    };
    const expired = {
      expiresAt: new Date('2026-12-17T05:59:59.000Z'),
      usedAt: null,
    };
    const alreadyUsed = {
      expiresAt: new Date('2026-12-17T07:00:00.000Z'),
      usedAt: new Date('2026-12-17T05:30:00.000Z'),
    };

    expect(isResetTokenValid(valid, now)).toBe(true);
    expect(isResetTokenValid(expired, now)).toBe(false);
    expect(isResetTokenValid(alreadyUsed, now)).toBe(false);
    expect(isResetTokenValid(null, now)).toBe(false);

    const tempPw = generateTemporaryPassword(12);
    expect(tempPw.length).toBeGreaterThanOrEqual(12);
  });
});

describe('Fase 9A — Validasi Bentrok Slot Survei & Pesan Konfirmasi WA', () => {
  const existing = [
    {
      propertyId: 'prop-1',
      agentId: 'agent-a',
      surveyTime: '09:00 WIB',
      status: 'Dikonfirmasi',
    },
    {
      propertyId: 'prop-2',
      agentId: 'agent-a',
      surveyTime: '11:00 WIB',
      status: 'Menunggu',
    },
    {
      propertyId: 'prop-1',
      agentId: 'agent-a',
      surveyTime: '14:00 WIB',
      status: 'Dibatalkan',
    },
    {
      propertyId: 'prop-1',
      agentId: 'agent-a',
      surveyTime: '16:00 WIB',
      status: 'Selesai',
    },
  ];

  it('mendeteksi bentrok pada unit sama maupun agen sama, serta mengabaikan Dibatalkan/Selesai', () => {
    const booked = findConflictingSlots(existing, 'prop-1', 'agent-a');
    expect(booked).toEqual(['09:00 WIB', '11:00 WIB']);

    expect(isSurveySlotConflicting(existing, 'prop-1', 'agent-a', '09:00 WIB')).toBe(true);
    // Bentrok karena agent-a sudah terjadwal di prop-2 pukul 11:00 WIB
    expect(isSurveySlotConflicting(existing, 'prop-1', 'agent-a', '11:00 WIB')).toBe(true);
    // Slot Dibatalkan & Selesai tetap tersedia
    expect(isSurveySlotConflicting(existing, 'prop-1', 'agent-a', '14:00 WIB')).toBe(false);
    expect(isSurveySlotConflicting(existing, 'prop-1', 'agent-a', '16:00 WIB')).toBe(false);
  });

  it('membentuk pesan WhatsApp konfirmasi/pengingat lengkap berisi nama, unit, tanggal, jam, dan status', () => {
    const msg = buildSurveyConfirmationWaMessage({
      customerName: 'Bapak Budi Santoso',
      propertyTitle: 'Rumah Pasir Putih PIK 2',
      surveyDateIso: '2026-12-20T00:00:00.000Z',
      surveyTime: '11:00 WIB',
      status: 'Dikonfirmasi',
    });

    expect(msg).toContain('Bapak Budi Santoso');
    expect(msg).toContain('Rumah Pasir Putih PIK 2');
    expect(msg).toContain('11:00 WIB');
    expect(msg).toContain('Survei Dikonfirmasi');
  });
});

describe('Fase 9A — Persistent Rate Limiter & Fallback In-Memory', () => {
  it('membatasi permintaan menggunakan in-memory saat env Upstash kosong', async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const r1 = await checkRateLimit('test:mem', { limit: 2, windowMs: 60_000 });
    const r2 = await checkRateLimit('test:mem', { limit: 2, windowMs: 60_000 });
    const r3 = await checkRateLimit('test:mem', { limit: 2, windowMs: 60_000 });

    expect(r1.allowed).toBe(true);
    expect(r1.backend).toBe('memory');
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
  });

  it('otomatis fallback ke in-memory tanpa melempar error jika Upstash Redis gagal/timeout', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://unreachable.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-token-1234567890';

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('Network down'));

    const res = await checkRateLimit('test:fallback', {
      limit: 3,
      windowMs: 60_000,
    });

    expect(res.allowed).toBe(true);
    expect(res.backend).toBe('memory');
    expect(errorSpy).toHaveBeenCalled();
  });
});

describe('Fase 9A — Revokasi Sesi via tokenVersion', () => {
  it('menyimpan tokenVersion di JWT dan menolak jika tidak cocok dengan versi di database', async () => {
    process.env.JWT_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';

    const token = await createSessionToken({
      id: 'user-1',
      name: 'Rendra Wijaya',
      email: 'admin@oxanoble.id',
      role: 'admin',
      tokenVersion: 2,
    });

    const decoded = await verifySessionToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.tokenVersion).toBe(2);

    expect(isTokenVersionMatch(decoded?.tokenVersion, 2)).toBe(true);
    expect(isTokenVersionMatch(decoded?.tokenVersion, 3)).toBe(false);
    expect(isTokenVersionMatch(undefined, 0)).toBe(false);
  });
});
