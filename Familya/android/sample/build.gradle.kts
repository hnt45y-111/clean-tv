plugins {
    alias(libs.plugins.app)
    alias(libs.plugins.kotlin)
}
android {
    namespace = "com.familya.sample"
    compileSdk = 36
    buildToolsVersion = "36.0.0"
    defaultConfig {
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }
    // stand-ins for the apps on a child's phone; the second one has the name of a well known copy of YouTube, because the test phones have YouTube itself
    flavorDimensions += "part"
    productFlavors {
        create("game") { applicationId = "com.familya.sample" }
        create("tube") { applicationId = "app.revanced.android.youtube" }
        create("web") { applicationId = "com.familya.sample.web" }
        create("home") { applicationId = "com.familya.sample.home" }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }
