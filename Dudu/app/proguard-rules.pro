# GeckoView ships its own consumer rules. Keep JSON bridge models readable.
-keep class org.mozilla.geckoview.** { *; }
-dontwarn org.mozilla.**
-dontwarn okhttp3.internal.platform.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**

# jump3r: the javax.sound based front end is unused on Android
-dontwarn javax.sound.**
