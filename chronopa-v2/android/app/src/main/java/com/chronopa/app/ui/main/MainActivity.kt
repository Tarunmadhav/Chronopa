package com.chronopa.app.ui.main

import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.chronopa.app.R
import com.chronopa.app.ui.auth.AuthActivity
import com.chronopa.app.ui.home.HomeScreen
import com.chronopa.app.ui.settings.SettingsScreen
import com.chronopa.app.ui.theme.ChronoPaTheme
import com.chronopa.app.viewmodel.AuthViewModel
import com.chronopa.app.viewmodel.MainViewModel
import com.chronopa.app.di.ServiceLocator

/**
 * Main activity that handles navigation between auth and main app screens
 */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Initialize service locator
        ServiceLocator.init(applicationContext)

        setContent {
            // Observe authentication state
            val authViewModel: AuthViewModel = ServiceLocator.getInstance(applicationContext).getAuthViewModel()
            val authState by authViewModel.uiState.collectAsStateWithLifecycle()

            // State to track whether user is logged in
            var isLoggedIn by remember { mutableStateOf(false) }
            var showAuth by remember { mutableStateOf(true) }

            // Update login state based on auth events
            if (authState is com.chronopa.app.data.model.Resource.Success<*>) {
                isLoggedIn = true
                showAuth = false
            }

            MainApp(
                isLoggedIn = isLoggedIn,
                onLoginSuccess = {
                    isLoggedIn = true
                    showAuth = false
                },
                onLogout = {
                    isLoggedIn = false
                    showAuth = true
                }
            )
        }
    }
}

@Composable
fun MainApp(
    isLoggedin: Boolean,
    onLoginSuccess: () -> Unit,
    onLogout: () -> Unit
) {
    if (isLoggedin) {
        MainAppContent(onLogout = onLogout)
    } else {
        AuthContent(onLoginSuccess = onLoginSuccess)
    }
}

@Composable
fun AuthContent(onLoginSuccess: () -> Unit) {
    // In a real app, you would use proper navigation
    // For this example, we'll just show the login screen directly
    AuthActivityAuthContent(
        onLoginSuccess = onLoginSuccess
    )
}

@Composable
fun AuthActivityAuthContent(
    onLoginSuccess: () -> Unit
) {
    // This would normally be in a separate Activity, but for simplicity
    // we're embedding it here
    val context = LocalContext.current
    val authViewModel: AuthViewModel = ServiceLocator.getInstance(context).getAuthViewModel()

    AuthActivityLoginScreen(
        viewModel = authViewModel,
        onLoginSuccess = onLoginSuccess
    )
}

@Composable
fun MainAppContent(
    onLogout: () -> Unit
) {
    // Use a simple tab-based navigation for the main app
    val selectedTab by rememberSaveable { mutableStateOf(0) }

    Scaffold(
        bottomBar = {
            BottomNavigation {
                BottomNavigationItem(
                    selected = selectedTab == 0,
                    onClick = { selectedTab = 0 },
                    icon = { Icon(Icons.Default.Home, contentDescription = "Home") },
                    label = { Text("Home") }
                )
                BottomNavigationItem(
                    selected = selectedTab == 1,
                    onClick = { selectedTab = 1 },
                    icon = { Icon(Icons.Default.EventAvailable, contentDescription = "Calendar") },
                    label = { Text("Calendar") }
                )
                BottomNavigationItem(
                    selected = selectedTab == 2,
                    onClick = { selectedTab = 2 },
                    icon = { Icon(Icons.Default.CheckCircleOutline, contentDescription = "Tasks") },
                    label = { Text("Tasks") }
                )
                BottomNavigationItem(
                    selected = selectedTab == 3,
                    onClick = { selectedTab = 3 },
                    icon = { Icon(Icons.Default.Alarm, contentDescription = "Reminders") },
                    label = { Text("Reminders") }
                )
                BottomNavigationItem(
                    selected = selectedTab == 4,
                    onClick = { selectedTab = 4 },
                    icon = { Icon(Icons.Default.Person, contentDescription = "Profile") },
                    label = { Text("Profile") }
                )
            }
        }
    ) { innerPadding ->
        when (selectedTab) {
            0 -> HomeScreen()
            1 -> /* CalendarScreen() */ Text("Calendar Screen - Coming Soon") // Placeholder
            2 -> /* TaskScreen() */ Text("Tasks Screen - Coming Soon") // Placeholder
            3 -> /* ReminderScreen() */ Text("Reminders Screen - Coming Soon") // Placeholder
            4 -> SettingsScreen(onLogout = onLogout)
        }
    }
}

// Factory for creating AuthViewModel
class AuthViewModelFactory(private val context: Context) :
    androidx.lifecycle.ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : androidx.lifecycle.ViewModel> create(modelClass: Class<T>): T {
        val serviceLocator = ServiceLocator.getInstance(context)
        return (serviceLocator.getAuthViewModel() as T)
    }
}

// Auth screen components
@Composable
fun AuthActivityLoginScreen(
    viewModel: AuthViewModel,
    onLoginSuccess: () -> Unit
) {
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            text = "Welcome to ChronoPA",
            style = MaterialTheme.typography.displayMedium,
            color = MaterialTheme.colorScheme.primary
        )
        Spacer(modifier = Modifier.height(16.dp))

        // Email field
        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            label = { Text("Email") },
            placeholder = { Text("Enter your email") },
            keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(keyboardType = androidx.compose.foundation.text.KeyboardType.Email),
            singleLine = true,
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
        )

        Spacer(modifier = Modifier.height(12.dp))

        // Password field
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            label = { Text("Password") },
            placeholder = { Text("Enter your password") },
            leadingIcon = {
                Icon(
                    painter = androidx.compose.ui.res.painterResource(id = R.drawable.ic_lock),
                    contentDescription = "Password"
                )
            },
            trailingIcon = {
                Icon(
                    painter = androidx.compose.ui.res.painterResource(id = R.drawable.ic_visibility_off),
                    contentDescription = "Toggle password visibility"
                )
            },
            isError = errorMessage != null,
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
        )

        errorMessage?.let {
            Text(
                text = it,
                color = MaterialTheme.colorScheme.error,
                style = MaterialTheme.typography.bodySmall,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        Spacer(modifier = Modifier.height(24.dp))

        // Login button
        Button(
            onClick = {
                // Validate inputs
                if (email.isBlank()) {
                    errorMessage = "Please enter your email"
                    return@onClick
                }
                if (password.isBlank()) {
                    errorMessage = "Please enter your password"
                    return@onClick
                }

                // In a real app, you would validate email format here
                isLoading = true
                // Simulate calling the view model
                // viewModel.login(email, password)

                // For demo purposes, simulate successful login after delay
                Thread.sleep(1000)
                isLoading = false
                onLoginSuccess()
            },
            enabled = !isLoading,
            isLoading = isLoading,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(24.dp),
                    color = MaterialTheme.colorScheme.onPrimary
                )
            } else {
                Text("Sign In")
            }
        }

        Spacer(modifier = Modifier.height(16.dp))

        // Sign up link
        Row(
            horizontalArrangement = Arrangement.Center,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("Don't have an account? ")
            Text(
                text = "Sign up",
                color = MaterialTheme.colorScheme.primary,
                style = MaterialTheme.typography.labelLarge,
                modifier = Modifier
                    .clickable {
                        // Navigate to registration screen
                    }
            )
        }
    }
}