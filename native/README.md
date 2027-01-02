# NativeBridge (Kotlin Capacitor plugin)

**Not wired up or compiled yet.** This repository has no Capacitor or `android/` project, so the file is
kept here. Do not create `android/` by hand: `npx cap add android` refuses to run if the folder exists.

Once the Android project exists:

1. Copy `native/android/app/src/main/java/com/ipsaorbit/app/NativeBridge.kt` to the same path under `android/`.
   If your app id is not `com.ipsaorbit.app`, change the folder and the `package` line to match.
2. Turn on Kotlin in Gradle (the `org.jetbrains.kotlin.android` plugin).
3. Add to `AndroidManifest.xml`:
   `<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />`
4. Register it in the Java `MainActivity`, before `super.onCreate`:

   ```java
   @Override
   public void onCreate(Bundle savedInstanceState) {
       registerPlugin(NativeBridge.class);
       super.onCreate(savedInstanceState);
   }
   ```

From the web app: `registerPlugin('NativeBridge').getDeviceInfo()` (from `@capacitor/core`).
