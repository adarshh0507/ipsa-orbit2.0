package com.ipsaorbit.app

import android.content.pm.ActivityInfo
import android.os.Build
import android.os.Bundle
import com.google.androidbrowserhelper.trusted.LauncherActivity as TwaLauncherActivity

/**
 * Opens the IPSA ORBIT website full screen as a Trusted Web Activity. It runs in the phone's
 * browser engine, not a WebView, so Google sign-in works the same as on the web.
 */
class LauncherActivity : TwaLauncherActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Android 8.0 does not allow a translucent activity to fix its orientation
        if (Build.VERSION.SDK_INT > Build.VERSION_CODES.O) {
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT
        }
    }
}
