# ChronoPA v2 Database Schema

## Tables
- users: id, email, password_hash, encrypted_name, totp_*, auto_lock_minutes, theme_color, timezone, streak_count, last_streak_date, email_verified, otp_email_enabled, created_at, updated_at
- events: id, user_id, title, description, location, start_time, end_time, all_day, color, recurrence_rule, search_vector, created_at, updated_at
- tasks: id, user_id, title, notes, priority, due_date, linked_event_id, completed, completed_at, created_at, updated_at
- reminders: id, user_id, event_id, task_id, fire_at, offset_minutes, status, snoozed_until, checkin_response, natural_language_input, retry_count, bull_job_id, created_at, updated_at
- otp_codes: id, email, code, purpose, expires_at, used, created_at
- sessions: id, user_id, refresh_token_hash, device_name, device_type, ip_address, user_agent, last_active, revoked, revoked_at, created_at, updated_at
- push_subscriptions: id, user_id, platform, endpoint, p256dh, auth_key, fcm_token, is_active, created_at, updated_at

## RLS Pattern
All tables use: SET LOCAL app.current_user_id = 'uuid' before every query
Function: withUser(userId, async (client) => { ... })

## Key Indexes
- events: (user_id, start_time, end_time), GIN(search_vector)
- tasks: (user_id, due_date) WHERE completed=FALSE
- reminders: (user_id, fire_at) WHERE status='pending'
- users: (email)
- sessions: (user_id, revoked), (refresh_token_hash)
- push_subscriptions: (user_id, is_active), (fcm_token) WHERE fcm_token IS NOT NULL