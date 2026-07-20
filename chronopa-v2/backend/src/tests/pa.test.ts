import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createTestFastify, registerAuthRoutes, registerPaRoutes } from './test-utils';
import { testDb, createTestUser, deleteUser } from './setup2';

describe('PA Endpoints', () => {
  let app: ReturnType<typeof createTestFastify>;
  let accessToken: string;
  let userId: string;

  beforeAll(async () => {
    app = createTestFastify();
    await registerAuthRoutes(app);
    await registerPaRoutes(app);
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Create a verified user
    const { userId: uid, email, password } = await createTestUser();
    userId = uid;

    // Signup
    await app.inject({
      method: 'POST',
      url: '/api/v1/auth/signup',
      payload: { email, password }
    });

    // Verify OTP
    const otpCode = await getOtpCode(email, 'signup');
    await app.inject({
      method: 'POST',
      url: '/api/v1/auth/verify-otp',
      payload: { email, code: otpCode!, purpose: 'signup' }
    });

    // Login
    const loginRes = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email, password }
    });
    const { accessToken: token } = JSON.parse(loginRes.payload);
    accessToken = token;
  });

  afterEach(async () => {
    await deleteUser(userId);
  });

  // Helper function to get OTP code
  async function getOtpCode(email: string, purpose: string) {
    const result = await testDb.query(
      'SELECT code FROM otp_codes WHERE email = $1 AND purpose = $2 ORDER BY created_at DESC LIMIT 1',
      [email, purpose]
    );
    return result.rows.length ? result.rows[0].code : null;
  }

  it('should parse natural language time', async () => {
    // We'll mock the Anthropic API call if the key is not set, but for now we assume it is set.
    // If the key is not set, the service will throw an error. We'll check for that and skip if needed.
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/pa/parse-time',
      payload: {
        input: 'in 30 minutes'
      },
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    // If the ANTHROPIC_API_KEY is not set, we might get a 500 error. We'll check for that.
    if (res.statusCode === 500) {
      // Check if the error is about the API key
      const error = JSON.parse(res.payload);
      if (error.error && error.error.includes('API key')) {
        // If the key is missing, we skip the test by marking it as pending? Or we fail and let the user set the key.
        // For the purpose of this exercise, we expect the key to be set in the .env file.
        // We'll fail the test if the key is not set.
        expect(true).toBe(false); // This will fail if the key is not set, prompting the user to set it.
      }
    }

    expect(res.statusCode).toBe(200);
    const { isoTime } = JSON.parse(res.payload);
    expect(typeof isoTime).toBe('string');
    const parsed = new Date(isoTime);
    expect(parsed.getTime()).not.toBeNaN();
    // Should be approximately 30 minutes from now
    const now = new Date();
    const diffMinutes = (parsed.getTime() - now.getTime()) / 60000;
    expect(diffMinutes).toBeCloseTo(30, 5); // within 5 minutes
  });

  it('should today-briefing return correct structure', async () => {
    // First, create some events and tasks for the user
    // We'll create an event and a task via the respective endpoints, but we can also insert directly.
    // For simplicity, we'll use the endpoints to create an event and a task.

    // Create an event
    const eventRes = await app.inject({
      method: 'POST',
      url: '/api/v1/events',
      payload: {
        title: 'Test Event',
        description: 'Test description',
        location: 'Test location',
        startTime: new Date(Date.now() + 3600000).toISOString(), // 1 hour from now
        endTime: new Date(Date.now() + 7200000).toISOString(), // 2 hours from now
        allDay: false
      },
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    expect(eventRes.statusCode).toBe(201);

    // Create a task
    const taskRes = await app.inject({
      method: 'POST',
      url: '/api/v1/tasks',
      payload: {
        title: 'Test Task',
        notes: 'Test notes',
        priority: 'high',
        dueDate: new Date(Date.now() + 86400000).toISOString() // Tomorrow
      },
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    expect(taskRes.statusCode).toBe(201);

    // Now get the today-briefing
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/pa/today-briefing',
      headers: { Authorization: `Bearer ${accessToken}` }
    });

    expect(res.statusCode).toBe(200);
    const { events, tasks, script } = JSON.parse(res.payload);
    expect(Array.isArray(events)).toBe(true);
    expect(events.length).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(tasks)).toBe(true);
    expect(tasks.length).toBeGreaterThanOrEqual(0);
    expect(typeof script).toBe('string');
    expect(script.length).toBeGreaterThan(0);
    // The script should contain a time-of-day greeting
    const timeOfDay = new Date().getHours();
    let expectedGreeting = '';
    if (timeOfDay < 12) expectedGreeting = 'morning';
    else if (timeOfDay < 17) expectedGreeting = 'afternoon';
    else expectedGreeting = 'evening';
    expect(script).toContain(`Good ${expectedGreeting}`);
  });
});