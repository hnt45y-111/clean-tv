package com.dudu.browser

import android.app.Application
import org.mozilla.geckoview.GeckoRuntime
import org.mozilla.geckoview.GeckoRuntimeSettings

class DuduApp : Application() {
    override fun onCreate() {
        super.onCreate()
        L.init(this)
        S.init(this)
        Library.init(this)
        Downloads.init(this)
        DownloadService.channels(this)
    }

    companion object {
        /** GeckoRuntime must be created once per process, from the main thread. */
        fun runtime(app: Application): GeckoRuntime {
            if (!Tabs.isReady()) {
                val settings = GeckoRuntimeSettings.Builder()
                    .javaScriptEnabled(true)
                    .consoleOutput(false)
                    .aboutConfigEnabled(true)
                    .loginAutofillEnabled(true)
                    .forceUserScalableEnabled(false)
                    .globalPrivacyControlEnabled(true)
                    .preferredColorScheme(GeckoRuntimeSettings.COLOR_SCHEME_SYSTEM)
                    .build()
                Tabs.runtime = GeckoRuntime.create(app, settings)
                Shield.install(Tabs.runtime)
            }
            return Tabs.runtime
        }
    }
}
