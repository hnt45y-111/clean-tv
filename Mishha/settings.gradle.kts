pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        // Maven Central mirror for Robolectric's large Android images (Central often throttles them)
        maven("https://maven-central.storage-download.googleapis.com/maven2/") { content { includeModule("org.robolectric", "android-all-instrumented") } }
        mavenCentral()
    }
}
rootProject.name = "Mishha"
include(":app")
