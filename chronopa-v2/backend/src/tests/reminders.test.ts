import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createTestFastify, registerAuthRoutes, registerEventRoutes, registerReminderRoutes } from './test-utils';
import { testDb, createTestUser, deleteUser } from './setup2';
import { scheduleReminder, cancelReminder } from '../queue/helpers';