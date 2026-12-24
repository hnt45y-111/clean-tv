import java.util.Properties

plugins {
    alias(libs.plugins.app)
    alias(libs.plugins.kotlin)
    alias(libs.plugins.compose)
    alias(libs.plugins.serialization)
}
android {
    namespace = "com.familya.kids"
    compileSdk = 36
    buildToolsVersion = "36.0.0"
    defaultConfig {
        applicationId = "com.familya.kids"
        minSdk = 26
        targetSdk = 36
        // the tests build a version that is newer than every other one
        val test = providers.gradleProperty("build").orNull
        versionCode = test?.toInt() ?: 4
        versionName = test ?: "1.1"
    }
    // the key is not part of this repository: a file outside of it, named by FAMILYA_KEY, holds storeFile and storePassword
    val key = System.getenv("FAMILYA_KEY")?.let(::file)?.takeIf { it.exists() }?.let { f -> Properties().apply { f.inputStream().use(::load) } }
    if (key != null) signingConfigs.create("family") {
        storeFile = file(key.getProperty("storeFile"))
        storePassword = key.getProperty("storePassword")
        keyAlias = "familya"
        keyPassword = key.getProperty("storePassword")
    }
    buildTypes {
        release { signingConfig = signingConfigs.findByName("family") }
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    testOptions.unitTests {
        isIncludeAndroidResources = true
        all {
            it.systemProperty("shots", rootProject.file("build/shots-child").path)
            it.maxHeapSize = "3g"
        }
    }
    sourceSets["test"].java.srcDir("../shots")
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
kotlin { compilerOptions { jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17 } }
dependencies {
    implementation(project(":core"))
    debugImplementation(libs.compose.test.manifest)
    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(libs.compose.test)
    testImplementation(libs.test.core)
    testImplementation(libs.okhttp.server)
}
