package com.chronopa.app.ui.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.navigation.Companion.navArguments
import androidx.navigation.NavHostController
import androidx.navigation.compose.ComposableSingletons
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.rememberNavController
import com.chronopa.app.ServiceLocator
import com.chronopa.app.ui.auth.AuthActivity
import com.chronopa.app.ui.auth.LoginScreen
import com.chronopa.app.ui.auth.RegisterScreen
import com.chronopa.app.ui.home.HomeScreen
import com.chronopa.app.ui.settings.SettingsScreen
import com.chronopa.app.viewmodel.AuthViewModel
import com.chronopa.app.viewmodel.MainViewModel
import androidx.lifecycle.viewmodel.compose.viewModel

object Navigation {
    private const val HOME = "home"
    private const val LOGIN = "login"
    private const val REGISTER = "register"
    private const val SETTINGS = "settings"

    @Composable
    fun rememberNavController(): NavHostController = remember {
        androidx.navigation.compose.rememberNavController()
    }

    @Composable
    fun AppNavHost(
        modifier: androidx.compose.ui.Modifier = androidx.compose.ui.Modifier,
        startDestination: String = LOGIN
    ) {
        val navController = rememberNavController()
        val context = LocalContext.current
        val viewModelFactory = viewModelFactory {
            ServiceLocator.getInstance(context.applicationContext).getAuthViewModel()
        }
        val mainViewModelFactory = viewModelFactory {
            ServiceLocator.getInstance(context.applicationContext).getMainViewModel(context.applicationContext)
        }

        NavHost(
            navController = navController,
            modifier = modifier,
            startDestination = startDestination
        ) {
            composable(LOGIN) {
                LoginScreen(
                    viewModel = viewModelFactory(),
                    onLoginSuccess = { success ->
                        if (success) {
                            navController.navigate(HOME) {
                                launchSingleTop = true
                                restoreState = true
                            }
                        }
                    }
                )
            }
            composable(REGISTER) {
                RegisterScreen(
                    onLoginSuccess = {
                        navController.navigate(LOGIN) {
                            launchSingleTop = true
                            restoreState = true
                            popUpTo(NAV_DESTINATION_START) {
                                saveState = true
                            }
                        }
                    }
                )
            }
            composable(HOME) {
                HomeScreen(
                    viewModel = mainViewModelFactory()
                )
            }
            composable(SETTINGS) {
                SettingsScreen(
                    onLogout = {
                        navController.navigate(LOGIN) {
                            launchSingleTop = true
                            restoreState = true
                            popUpTo(NAV_DESTINATION_START) {
                                saveState = true
                            }
                        }
                    }
                )
            }
        }
    }
}