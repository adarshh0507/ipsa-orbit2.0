package com.ipsaorbit.app

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.view.HapticFeedbackConstants
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** Small native helpers for the web app: device info, network status and a light haptic. */
@CapacitorPlugin(name = "NativeBridge")
class NativeBridge : Plugin() {

    @PluginMethod
    fun getDeviceInfo(call: PluginCall) {
        call.resolve(
            JSObject()
                .put("manufacturer", Build.MANUFACTURER)
                .put("model", Build.MODEL)
                .put("androidVersion", Build.VERSION.RELEASE)
                .put("sdk", Build.VERSION.SDK_INT)
        )
    }

    // Needs android.permission.ACCESS_NETWORK_STATE in the manifest.
    @PluginMethod
    fun getNetworkStatus(call: PluginCall) {
        val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val capabilities = manager.getNetworkCapabilities(manager.activeNetwork)
        val type = when {
            capabilities == null -> "none"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "wifi"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "cellular"
            else -> "other"
        }
        val connected = capabilities?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true
        call.resolve(JSObject().put("connected", connected).put("type", type))
    }

    // Uses the view's own haptics, which follow the phone's touch feedback setting.
    @PluginMethod
    fun hapticTap(call: PluginCall) {
        activity.runOnUiThread {
            val performed = bridge.webView.performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
            call.resolve(JSObject().put("performed", performed))
        }
    }
}
