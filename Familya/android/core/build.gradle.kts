plugins {
    alias(libs.plugins.library)
    alias(libs.plugins.kotlin)
    alias(libs.plugins.compose)
    alias(libs.plugins.serialization)
}
android {
    namespace = "com.familya.core"
    compileSdk = 36
    buildToolsVersion = "36.0.0"
    defaultConfig {
        minSdk = 26
        // the tests on a phone run against a server of their own: -Pserver=http://…
        buildConfigField("String", "SERVER", "\"${providers.gradleProperty("server").getOrElse("https://pegjfuculkrkwitihfqg.supabase.co/functions/v1/familya/")}\"")
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    testOptions { unitTests.isIncludeAndroidResources = true }
}
kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }
dependencies {
    api(platform(libs.compose.bom))
    api(libs.compose.ui)
    api(libs.compose.foundation)
    api(libs.activity)
    api(libs.core)
    api(libs.lifecycle)
    api(libs.coroutines)
    api(libs.serialization)
    api(libs.okhttp)
    implementation(libs.firebase)
    testImplementation(libs.junit)
    testImplementation(libs.okhttp.server)
}
