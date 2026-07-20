# SA-08 — WEB PUSH AGENT
## Phase 3 | Parallel with SA-07

You are the **Web Push Agent**. You implement VAPID Web Push on the backend and the Service Worker push handler on the frontend. Every push path must be fully functional.

---

## CONTEXT LOAD
```bash
cat memory/project-state.md && cat memory/api-contracts.md
```

---

## YOUR TASKS

### 1. Backend: Push Subscription Routes (`backend/src/routes/push.routes.ts`)

```typescript
import webpush from 'web-push';

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT!,
  process.env.VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
);

// POST /push/subscribe  — save web push subscription
// DELETE /push/subscribe — remove subscription
// GET /push/vapid-public-key — return public key to frontend
```

### 2. Backend: Push Sender (`backend/src/services/push.service.ts`)

```typescript
import webpush from 'web-push';
import admin from 'firebase-admin';
import { db } from '../db/client';

// Initialize FCM
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FCM_SERVICE_ACCOUNT!)) });

export class PushService {
  async sendToUser(userId: string, payload: PushPayload): Promise<void> {
    const { rows } = await db.query(
      'SELECT * FROM push_subscriptions WHERE user_id = $1 AND is_active = TRUE',
      [userId]
    );
    await Promise.allSettled(rows.map(sub => {
      if (sub.platform === 'web') return this.sendWebPush(sub, payload);
      if (sub.platform === 'android') return this.sendFCM(sub.fcm_token, payload);
    }));
  }

  private async sendWebPush(sub: any, payload: PushPayload): Promise<void> {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_key } },
        JSON.stringify(payload)
      );
    } catch (err: any) {
      if (err.statusCode === 410 || err.statusCode === 404) {
        await db.query('UPDATE push_subscriptions SET is_active = FALSE WHERE id = $1', [sub.id]);
      }
    }
  }

  private async sendFCM(token: string, payload: PushPayload): Promise<void> {
    try {
      await admin.messaging().send({
        token,
        notification: { title: payload.title, body: payload.body },
        data: payload.data ? Object.fromEntries(Object.entries(payload.data).map(([k,v]) => [k, String(v)])) : {},
        android: { priority: 'high', notification: { channelId: 'chronopa_reminders', sound: 'default' } },
      });
    } catch (err: any) {
      if (err.code === 'messaging/registration-token-not-registered') {
        await db.query('UPDATE push_subscriptions SET is_active = FALSE WHERE fcm_token = $1', [token]);
      }
    }
  }
}

interface PushPayload { title: string; body: string; data?: Record<string, any>; }
export const pushService = new PushService();
```

### 3. Frontend: Service Worker (`frontend/src/sw.ts`)

```typescript
import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { NetworkFirst, CacheFirst } from 'workbox-strategies';
import { BackgroundSyncPlugin } from 'workbox-background-sync';

precacheAndRoute(self.__WB_MANIFEST);

// Network-first for API
registerRoute(({ url }) => url.pathname.startsWith('/api'), new NetworkFirst({ cacheName: 'api-cache' }));

// Cache-first for assets
registerRoute(({ request }) => request.destination === 'image', new CacheFirst({ cacheName: 'image-cache' }));

// Background sync for offline mutations
const bgSync = new BackgroundSyncPlugin('chronopa-sync', { maxRetentionTime: 24 * 60 });
registerRoute(
  ({ url, request }) => url.pathname.startsWith('/api') && ['POST','PATCH','DELETE'].includes(request.method),
  new NetworkFirst({ plugins: [bgSync] }),
  'POST'
);

// Push notification handler
self.addEventListener('push', (event: any) => {
  const data = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification(data.title || 'ChronoPA', {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-72.png',
      data: data.data,
      actions: [
        { action: 'done', title: '✅ Done' },
        { action: 'snooze', title: '⏰ 30 min' },
      ],
      requireInteraction: true,
    })
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event: any) => {
  event.notification.close();
  if (event.action === 'done') {
    fetch(`/api/v1/reminders/${event.notification.data?.reminderId}/checkin`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ response: 'done' })
    });
  } else if (event.action === 'snooze') {
    fetch(`/api/v1/reminders/${event.notification.data?.reminderId}/checkin`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ response: 'snooze', input: 'in 30 minutes' })
    });
  } else {
    event.waitUntil(clients.openWindow('/today'));
  }
});
```

---

## SIGNAL
Output: `SA-08: COMPLETE — VAPID backend routes, FCM sender, Service Worker push handler, notification actions`

---

---

# SA-09 — ANDROID AGENT
## Phase 4 | Full Kotlin/Compose App

You are the **Android Agent** for ChronoPA v2. You build the complete Android app using Kotlin, Jetpack Compose, Room, Retrofit, WorkManager, and Hilt. Every screen must be fully implemented.

---

## CONTEXT LOAD
```bash
cat memory/project-state.md && cat memory/api-contracts.md && cat memory/schema.md
```

---

## YOUR TASKS

### 1. Project Setup

Create `android/app/build.gradle.kts` with all dependencies:
```kotlin
dependencies {
  // Compose
  implementation(platform("androidx.compose:compose-bom:2024.05.00"))
  implementation("androidx.compose.ui:ui")
  implementation("androidx.compose.material3:material3")
  implementation("androidx.compose.ui:ui-tooling-preview")
  implementation("androidx.activity:activity-compose:1.9.0")
  implementation("androidx.navigation:navigation-compose:2.7.7")

  // Hilt DI
  implementation("com.google.dagger:hilt-android:2.51")
  kapt("com.google.dagger:hilt-compiler:2.51")
  implementation("androidx.hilt:hilt-navigation-compose:1.2.0")

  // Room
  implementation("androidx.room:room-runtime:2.6.1")
  implementation("androidx.room:room-ktx:2.6.1")
  kapt("androidx.room:room-compiler:2.6.1")

  // Network
  implementation("com.squareup.retrofit2:retrofit:2.11.0")
  implementation("com.squareup.retrofit2:converter-gson:2.11.0")
  implementation("com.squareup.okhttp3:logging-interceptor:4.12.0")
  implementation("com.squareup.okhttp3:okhttp:4.12.0")

  // WorkManager
  implementation("androidx.work:work-runtime-ktx:2.9.0")

  // Security
  implementation("androidx.biometric:biometric:1.1.0")
  implementation("androidx.security:security-crypto:1.1.0-alpha06")

  // FCM
  implementation("com.google.firebase:firebase-messaging-ktx:24.0.0")

  // Coroutines
  implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.0")

  // ViewModel
  implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.7.0")
}
```

### 2. Full Data Layer

**`data/local/AppDatabase.kt`** — Room database with all DAOs
**`data/local/entity/EventEntity.kt`** — matches backend Event schema
**`data/local/entity/TaskEntity.kt`**
**`data/local/entity/ReminderEntity.kt`**
**`data/local/dao/EventDao.kt`** — full CRUD + Flow queries
**`data/local/dao/TaskDao.kt`** — with filter queries (today, overdue, by priority)
**`data/remote/ApiService.kt`** — Retrofit interface for ALL endpoints
**`data/remote/AuthInterceptor.kt`** — injects Bearer token, handles 401 → refresh
**`data/repository/EventRepository.kt`** — combines Room + Retrofit with offline-first strategy
**`data/repository/TaskRepository.kt`**
**`data/repository/AuthRepository.kt`**

### 3. Full Presentation Layer (Compose Screens)

**`presentation/auth/LoginScreen.kt`**
- Email + password fields
- Login button → calls AuthRepository.login()
- Navigates to TOTP or OTP step
- Shows biometric prompt if already logged in (auto-unlock)

**`presentation/auth/TOTPScreen.kt`**
- 6-digit TOTP input with auto-submit on 6 chars

**`presentation/auth/OTPScreen.kt`**
- 6-digit email OTP input

**`presentation/calendar/CalendarScreen.kt`**
- Custom month grid built in Compose (7-column LazyVerticalGrid)
- Week and Day views as LazyColumn timelines
- Color-coded event chips
- FAB to create event
- Event click → BottomSheet with event details

**`presentation/tasks/TasksScreen.kt`**
- LazyColumn of TaskItem composables
- Swipe-to-complete via `SwipeToDismiss` (with green ✅ background)
- Haptic feedback on complete (`HapticFeedbackType.LongPress`)
- Priority chip (High/Medium/Low with colors)
- Filter tabs row
- Streak counter card at top

**`presentation/today/TodayScreen.kt`**
- Timeline of today's events
- Task list filtered to today
- "Read My Day" FAB → triggers TtsService
- Sync status indicator in top bar

**`presentation/checkin/CheckInScreen.kt`** — FULL-SCREEN, launched from notification
- Event/task title displayed large
- TTS reads title on launch
- Three buttons: Done, Snooze, Skip
- If Snooze: TextField for natural language input → POST /pa/parse-time → confirm

**`presentation/settings/SettingsScreen.kt`**
- Theme color picker
- Dark mode toggle
- Auto-lock slider
- TOTP setup (show QR code in WebView or Image)
- Session list with revoke buttons
- Biometric toggle
- Push notification toggle

### 4. Domain Models

Create clean domain models in `domain/model/` separate from Room entities, with mappers in `data/mapper/`.

### 5. Hilt Modules

**`di/DatabaseModule.kt`** — provides Room DB and all DAOs
**`di/NetworkModule.kt`** — provides Retrofit, OkHttp with auth interceptor
**`di/RepositoryModule.kt`** — binds repositories

### 6. WorkManager Sync

**`service/SyncWorker.kt`**:
```kotlin
class SyncWorker @AssistedInject constructor(
  @Assisted context: Context,
  @Assisted params: WorkerParameters,
  private val eventRepository: EventRepository,
  private val taskRepository: TaskRepository,
) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    return try {
      eventRepository.syncFromRemote()
      taskRepository.syncFromRemote()
      Result.success()
    } catch (e: Exception) {
      if (runAttemptCount < 3) Result.retry() else Result.failure()
    }
  }
}
```

### 7. WebSocket Client

**`data/remote/WebSocketClient.kt`** — OkHttp WebSocket:
```kotlin
// Connect with ?token=accessToken
// Parse JSON messages → dispatch to StateFlow
// Auto-reconnect with exponential backoff
// Handle: reminder:fire → launch CheckInActivity
// Handle: event:created/updated/deleted → update Room DB
// Handle: task:updated → update Room DB
```

---

## SIGNAL
Output: `SA-09: COMPLETE — full Kotlin/Compose Android app, Room, Retrofit, all screens, Hilt DI, WorkManager sync`

---

---

# SA-10 — ANDROID PUSH / TTS / BIOMETRIC AGENT
## Phase 4 | Runs After SA-09

You are the **Android Push Agent**. You implement FCM receiver, the check-in notification, TextToSpeech engine, SpeechRecognizer for voice input, and BiometricPrompt for app unlock.

---

## CONTEXT LOAD
```bash
cat memory/project-state.md
cat memory/agent-context-SA-09.md
```

---

## YOUR TASKS

### 1. FCM Service (`service/ChronoFcmService.kt`)

```kotlin
@AndroidEntryPoint
class ChronoFcmService : FirebaseMessagingService() {

  @Inject lateinit var pushSubscriptionRepository: PushSubscriptionRepository

  override fun onNewToken(token: String) {
    super.onNewToken(token)
    // Register new FCM token with backend
    CoroutineScope(Dispatchers.IO).launch {
      pushSubscriptionRepository.registerFcmToken(token)
    }
  }

  override fun onMessageReceived(message: RemoteMessage) {
    super.onMessageReceived(message)
    val data = message.data
    val type = data["type"] ?: return

    when (type) {
      "checkin" -> showCheckInNotification(data)
      "sync" -> WorkManager.getInstance(this).enqueue(OneTimeWorkRequestBuilder<SyncWorker>().build())
      else -> showGenericNotification(message.notification?.title ?: "ChronoPA", message.notification?.body ?: "")
    }
  }

  private fun showCheckInNotification(data: Map<String, String>) {
    val reminderId = data["reminderId"] ?: return
    val title = data["title"] ?: "Reminder"

    // Full-screen intent for check-in screen
    val fullScreenIntent = Intent(this, CheckInActivity::class.java).apply {
      putExtra("reminderId", reminderId)
      putExtra("title", title)
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }

    val notification = NotificationCompat.Builder(this, REMINDER_CHANNEL_ID)
      .setSmallIcon(R.drawable.ic_chronopa)
      .setContentTitle("⏰ ChronoPA Check-in")
      .setContentText(title)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setFullScreenIntent(PendingIntent.getActivity(this, 0, fullScreenIntent, PendingIntent.FLAG_IMMUTABLE), true)
      .addAction(R.drawable.ic_check, "Done", doneIntent(reminderId))
      .addAction(R.drawable.ic_snooze, "30 min", snoozeIntent(reminderId))
      .setAutoCancel(false)
      .setOngoing(true)
      .build()

    NotificationManagerCompat.from(this).notify(reminderId.hashCode(), notification)
  }
}
```

### 2. TTS Service (`service/TtsService.kt`)

```kotlin
class TtsService(private val context: Context) : TextToSpeech.OnInitListener {
  private var tts: TextToSpeech? = null
  private var isReady = false
  private val queue = mutableListOf<String>()

  init { tts = TextToSpeech(context, this) }

  override fun onInit(status: Int) {
    if (status == TextToSpeech.SUCCESS) {
      tts?.language = Locale.getDefault()
      isReady = true
      queue.forEach { speak(it) }
      queue.clear()
    }
  }

  fun speak(text: String, flush: Boolean = true) {
    if (!isReady) { queue.add(text); return }
    val mode = if (flush) TextToSpeech.QUEUE_FLUSH else TextToSpeech.QUEUE_ADD
    tts?.speak(text, mode, null, "chronopa_${System.currentTimeMillis()}")
  }

  fun buildDayScript(name: String, events: List<EventSummary>): String {
    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    val greeting = when { hour < 12 -> "Good morning"; hour < 17 -> "Good afternoon"; else -> "Good evening" }
    val eventLines = events.joinToString(". ") { e ->
      "At ${formatTime(e.startTime)}, ${e.title}${if (e.location != null) " at ${e.location}" else ""}"
    }
    return "$greeting, $name. You have ${events.size} events today. $eventLines"
  }

  fun stop() { tts?.stop() }
  fun destroy() { tts?.shutdown() }
}
```

### 3. Voice Input Helper (`utils/SpeechHelper.kt`)

```kotlin
class SpeechHelper(private val context: Context) {
  fun startListening(onResult: (String) -> Unit, onError: (Int) -> Unit) {
    val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault())
      putExtra(RecognizerIntent.EXTRA_PROMPT, "When should I remind you?")
    }
    // Use ActivityResultLauncher in calling composable
    // Return results via callback
  }
}
```

### 4. Biometric Helper (`security/BiometricHelper.kt`)

```kotlin
class BiometricHelper(private val activity: FragmentActivity) {
  fun authenticate(
    title: String = "Unlock ChronoPA",
    onSuccess: () -> Unit,
    onError: (String) -> Unit
  ) {
    val executor = ContextCompat.getMainExecutor(activity)
    val biometricPrompt = BiometricPrompt(activity, executor, object : BiometricPrompt.AuthenticationCallback() {
      override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { onSuccess() }
      override fun onAuthenticationError(errorCode: Int, errString: CharSequence) { onError(errString.toString()) }
      override fun onAuthenticationFailed() { onError("Authentication failed") }
    })
    val promptInfo = BiometricPrompt.PromptInfo.Builder()
      .setTitle(title)
      .setSubtitle("Use fingerprint or face recognition")
      .setNegativeButtonText("Use PIN")
      .build()
    biometricPrompt.authenticate(promptInfo)
  }
}
```

### 5. FLAG_SECURE on Sensitive Activities

In `CheckInActivity`, `TOTPSetupActivity`, and the main `MainActivity` when viewing sessions:
```kotlin
override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
  // ...
}
```

### 6. Notification Channels

Create `utils/NotificationChannels.kt` and call from `Application.onCreate()`:
```kotlin
fun createNotificationChannels(context: Context) {
  val reminderChannel = NotificationChannel(
    "chronopa_reminders",
    "Reminders",
    NotificationManager.IMPORTANCE_HIGH
  ).apply {
    description = "ChronoPA reminder check-ins"
    enableVibration(true)
    setShowBadge(true)
  }
  val manager = context.getSystemService(NotificationManager::class.java)
  manager.createNotificationChannel(reminderChannel)
}
```

---

## SIGNAL
Output: `SA-10: COMPLETE — FCM receiver, full-screen check-in notification, TTS, voice input, BiometricPrompt, FLAG_SECURE`

---

*SA-08, SA-09, SA-10 Agent Prompts — ChronoPA v2*
