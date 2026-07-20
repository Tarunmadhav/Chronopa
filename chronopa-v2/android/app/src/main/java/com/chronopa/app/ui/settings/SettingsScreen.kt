package com.chronopa.app.ui.settings

import Androidx.activity.ComponentActivity
import Androidx.activity.compose.setContent
import Androidx.compose.foundation.clickable
import Androidx.compose.foundation.layout.*
import Androidx.compose.material3.*
import Androidx.compose.runtime.Composable
import Androidx.compose.ui.Modifier
import Androidx.compose.ui.unit.dp
import com.chronopa.app.R
import com.chronopa.app.ui.theme.ChronoPaTheme
import com.chronopa.app.viewmodel.MainViewModel
import androidx.lifecycle.viewmodel.compose.viewModel

@Composable
fun SettingsScreen(
    viewModel: MainViewModel = viewModel(),
    onLogout: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        // Header
        Text(
            text = "Settings",
            style = MaterialTheme.typography.displaySmall,
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 24.dp)
        )

        // Settings items
        SettingsItem(
            icon = Icons.Default.Person,
            label = "Profile",
            onClick = { /* TODO: Navigate to profile */ }
        )
        Divider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 1.dp)

        SettingsItem(
            icon = Icons.Default.NotificationsNone,
            label = "Notifications",
            onClick = { /* TODO: Navigate to notifications settings */ }
        )
        Divider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 1.dp)

        SettingsItem(
            icon = Icons.Default.Lock,
            label = "Security & Privacy",
            onClick = { /* TODO: Navigate to security settings */ }
        )
        Divider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 1.dp)

        SettingsItem(
            icon = Icons.Default.Info,
            label = "About",
            onClick = { /* TODO: Show about dialog */ }
        )
        Divider(color = MaterialTheme.colorScheme.outlineVariant, thickness = 1.dp)

        Spacer(modifier = Modifier.height(24.dp))

        // Logout button
        Button(
            onClick = {
                // In a real app, you would call viewModel.logout()
                onLogout()
            },
            color = MaterialTheme.colorScheme.errorContainer,
            contentColor = MaterialTheme.colorScheme.onError,
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
        ) {
            Text("Log Out")
        }
    }
}

@Composable
fun SettingsItem(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
            .padding(16.dp),
        verticalAlignment = Arrangement.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = "$label icon",
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(24.dp)
        )
        Spacer(modifier = Modifier.width(16.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.titleMedium
        )
        Spacer(modifier = Modifier.weight(1f))
        Icon(
            imageVector = Icons.Default.ChevronRight,
            contentDescription = "Next",
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(20.dp)
        )
    }
}