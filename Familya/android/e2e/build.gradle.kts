// A test that drives both apps on a phone or an emulator from outside, the way a hand does. It instruments only itself, so the apps run
// exactly as they do for a family. See run.sh.
plugins {
    alias(libs.plugins.app)
    alias(libs.plugins.kotlin)
}
android {
    namespace = "com.familya.e2e"
    compileSdk = 36
    buildToolsVersion = "36.0.0"
    defaultConfig {
        applicationId = "com.familya.e2e"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }
    packaging.resources.excludes += listOf("META-INF/LICENSE*", "META-INF/AL2.0", "META-INF/LGPL2.1")
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }
dependencies {
    implementation(project(":core"))
    implementation(libs.junit)
    implementation(libs.test.runner)
    implementation(libs.test.core)
    implementation(libs.test.junit)
    implementation(libs.uiautomator)
}
