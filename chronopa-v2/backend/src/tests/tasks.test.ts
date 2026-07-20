import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createTestFastify, registerAuthRoutes, registerTaskRoutes } from './test-utils';
import { testDb, createTestUser, deleteUser } from './setup2';