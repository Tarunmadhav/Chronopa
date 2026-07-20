import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';

export function generateAccessToken(payload: object, expiresIn: string): string {
  return jwt.sign(payload, process.env.JWT_SECRET!, { expiresIn } as any);
}

export function generateRefreshToken(): string {
  return randomBytes(64).toString('hex');
}

export function hashToken(token: string): string {
  const crypto = require('crypto');
  return crypto.createHash('sha256').update(token).digest('hex');
}