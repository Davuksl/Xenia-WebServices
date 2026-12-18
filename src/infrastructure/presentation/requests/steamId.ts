import { BadRequestException } from '@nestjs/common';

// SteamID64 must stay a decimal string to preserve all bits in JSON.
export function parseSteamId(value: unknown): string | undefined {
  if (value == null) return undefined;
  if (typeof value !== 'string' || !/^[1-9]\d{16}$/.test(value)) {
    throw new BadRequestException('Invalid SteamID64.');
  }
  return value;
}
