package com.chronopa.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import com.chronopa.app.ui.navigation.Navigation
import com.chronopa.app.ui.theme.ChronoPaTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Initialize service locator
        ServiceLocator.init(application)
        setContent {
            MaterialTheme(
                colorScheme = if (isSystemInDarkTheme()) {
                    DarkColorScheme
                } else {
                    LightColorScheme
                }
            ) {
                App()
            }
        }
    }

    @Composable
    fun App() {
        // In a real app, you would check authentication state here
        // For now, we'll show the login screen
        Navigation.AppNavHost()
    }
}

// Simple color schemes for demonstration
private val LightColorScheme = android.content.res.ColorStateList.valueOf(
    android.graphics.Color.BLACK
)

private val DarkColorScheme = android.content.res.ColorStateList.valueOf(
    android.graphics.Color.WHITE
)