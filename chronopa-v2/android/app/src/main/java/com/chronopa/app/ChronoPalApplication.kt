package com.chronopa.app

import android.app.Application
import javax.inject.Inject

class ChronoPalApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        // Initialize Firebase, Hilt, etc.
    }
}