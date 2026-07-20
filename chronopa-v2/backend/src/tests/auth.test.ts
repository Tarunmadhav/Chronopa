import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createTestFastify, registerAuthRoutes } from './test-utils';
import { testDb, createTestUser, deleteUser, getOtpCode, clearOtpCodes } from './setup2';