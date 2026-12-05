import java.util.Properties
import java.net.URI

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("com.google.devtools.ksp")
}

// Signing and the activation-code secret never live in the repository:
// they come from Mishha/signing.properties (local) or from environment variables (CI secrets).
val signing = Properties().apply {
    val f = rootProject.file("signing.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun secret(key: String): String? = System.getenv(key) ?: signing.getProperty(key)

android {
    namespace = "com.mishha.scan"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.mishha.scan"
        minSdk = 24
        targetSdk = 35
        versionCode = (project.findProperty("buildNum")?.toString()?.toInt() ?: 1)
        versionName = "1.0." + (project.findProperty("buildNum")?.toString() ?: "0")
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }
        buildConfigField("String", "CODE_SECRET", "\"" + (secret("MISHHA_CODE_SECRET") ?: "dev-only-secret") + "\"")
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        create("release") {
            val ks = secret("MISHHA_KEYSTORE")
            if (ks != null) {
                storeFile = rootProject.file(ks)
                storePassword = secret("MISHHA_STORE_PASS")
                keyAlias = secret("MISHHA_KEY_ALIAS")
                keyPassword = secret("MISHHA_KEY_PASS")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (secret("MISHHA_KEYSTORE") != null) signingConfig = signingConfigs.getByName("release")
        }
        debug {
            applicationIdSuffix = ".debug"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    packaging {
        // native libraries are stored compressed and extracted on install: smaller APK, and JavaCPP finds them
        jniLibs.useLegacyPackaging = true
        resources.excludes += listOf("org/bouncycastle/pqc/**", "org/bouncycastle/x509/*.properties",
            "META-INF/*.kotlin_module", "META-INF/DEPENDENCIES", "META-INF/LICENSE*", "META-INF/NOTICE*",
            "META-INF/native-image/**", "META-INF/versions/**", "META-INF/maven/**",
            "org/bytedeco/**/linux-x86_64/**", "org/bytedeco/**/*.h", "org/bytedeco/**/include/**"
        )
    }
    testOptions {
        unitTests {
            isIncludeAndroidResources = true; isReturnDefaultValues = true
            all { t ->
                // Robolectric's Android image comes through Gradle (and its proxy), not Robolectric's own downloader
                t.dependsOn(robolectricJars)
                t.systemProperty("robolectric.offline", "true")
                t.systemProperty("robolectric.dependency.dir", layout.buildDirectory.dir("robolectric").get().asFile.absolutePath)
            }
        }
    }
    lint {
        abortOnError = false
        checkReleaseBuilds = false
    }
}

// Tesseract language data (ara best + ara fast + eng fast). Downloaded once, never committed.
val tessDir = file("src/main/assets/tessdata")
val fetchTessdata by tasks.registering {
    outputs.dir(tessDir)
    doLast {
        val files = mapOf(
            // script/Arabic reads Arabic-Indic digits much better than the "ara" language model
            "best/Arabic.traineddata" to "https://raw.githubusercontent.com/tesseract-ocr/tessdata_best/main/script/Arabic.traineddata",
            "fast/Arabic.traineddata" to "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/script/Arabic.traineddata",
            "eng.traineddata" to "https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/eng.traineddata"
        )
        files.forEach { (name, url) ->
            val out = File(tessDir, name)
            if (!out.exists() || out.length() < 100_000) {
                out.parentFile.mkdirs()
                logger.lifecycle("Downloading $name")
                URI(url).toURL().openStream().use { input -> out.outputStream().use { input.copyTo(it) } }
                check(out.length() > 100_000) { "Download of $name failed" }
            }
        }
    }
}
tasks.matching { it.name == "preBuild" }.configureEach { dependsOn(fetchTessdata) }

val robolectricAndroid: Configuration by configurations.creating
dependencies {
    robolectricAndroid("org.robolectric:android-all-instrumented:14-robolectric-10818077-i7")
    robolectricAndroid("org.robolectric:android-all-instrumented:15-robolectric-12650502-i7")
}
val robolectricJars by tasks.registering(Copy::class) {
    from(robolectricAndroid)
    into(layout.buildDirectory.dir("robolectric"))
}

val bytedeco = "1.5.9"
val nativeAbis = listOf("android-arm64", "android-arm")

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.3")
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.navigation:navigation-compose:2.8.5")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.fragment:fragment-ktx:1.8.5")
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.exifinterface:exifinterface:1.3.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    val camerax = "1.4.1"
    implementation("androidx.camera:camera-core:$camerax")
    implementation("androidx.camera:camera-camera2:$camerax")
    implementation("androidx.camera:camera-lifecycle:$camerax")
    implementation("androidx.camera:camera-view:$camerax")

    val room = "2.6.1"
    implementation("androidx.room:room-runtime:$room")
    implementation("androidx.room:room-ktx:$room")
    ksp("androidx.room:room-compiler:$room")

    // edge detection, perspective and filters
    implementation("org.opencv:opencv:4.10.0")
    // offline OCR (Tesseract 5 LSTM) through JavaCPP
    implementation("org.bytedeco:javacpp:$bytedeco")
    implementation("org.bytedeco:leptonica:1.83.0-$bytedeco")
    implementation("org.bytedeco:tesseract:5.3.1-$bytedeco")
    nativeAbis.forEach { abi ->
        implementation("org.bytedeco:javacpp:$bytedeco:$abi")
        implementation("org.bytedeco:leptonica:1.83.0-$bytedeco:$abi")
        implementation("org.bytedeco:tesseract:5.3.1-$bytedeco:$abi")
    }
    // PDF: read, write, encrypt, merge, annotate
    implementation("com.tom-roush:pdfbox-android:2.0.27.0")
    // QR and barcodes
    implementation("com.google.zxing:core:3.5.3")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.14.1")
    testImplementation("androidx.test:core:1.6.1")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    testImplementation("org.openpnp:opencv:4.9.0-0")
    testImplementation("org.bytedeco:javacpp:$bytedeco:linux-x86_64")
    testImplementation("org.bytedeco:leptonica:1.83.0-$bytedeco:linux-x86_64")
    testImplementation("org.bytedeco:tesseract:5.3.1-$bytedeco:linux-x86_64")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
