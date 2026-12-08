import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Where the API lives. Change with -PcimApiUrl=... or the CIM_API_URL environment variable.
val apiUrl: String = (findProperty("cimApiUrl") as String?)?.takeIf { it.isNotBlank() }
    ?: System.getenv("CIM_API_URL")?.takeIf { it.isNotBlank() }
    ?: "https://cimindia-platform.singhveeta.workers.dev/api"

// CIM's own signing key lives outside the project, so it is never committed
val signingFile = file((findProperty("cimSigning") as String?) ?: "../../../../cim-signing/keystore.properties")
val signingProps = Properties().apply { if (signingFile.exists()) signingFile.inputStream().use { load(it) } }

android {
    namespace = "co.cimindia.student"
    compileSdk = 36

    defaultConfig {
        applicationId = "co.cimindia.student"
        minSdk = 24
        targetSdk = 36
        // Play needs a higher number for every upload: -PcimVersionCode=2
        versionCode = (findProperty("cimVersionCode") as String?)?.toInt() ?: 8
        versionName = "2.0.0"
        buildConfigField("String", "API_URL", "\"${apiUrl.trimEnd('/')}\"")
    }

    signingConfigs {
        if (signingFile.exists()) create("cim") {
            storeFile = signingFile.parentFile.resolve(signingProps.getProperty("storeFile"))
            storePassword = signingProps.getProperty("storePassword")
            keyAlias = signingProps.getProperty("keyAlias")
            keyPassword = signingProps.getProperty("keyPassword")
        }
    }

    buildTypes {
        release {
            // Signed with CIM's key when it is on this computer, otherwise left unsigned
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("cim")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.09.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.9.4")
    implementation("androidx.navigation:navigation-compose:2.9.4")
    // Background news checks and reminders (no Firebase, no push service)
    implementation("androidx.work:work-runtime-ktx:2.10.5")
    // Draws LaTeX to a native Drawable (no WebView)
    implementation("ru.noties:jlatexmath-android:0.2.0")
    implementation("androidx.camera:camera-camera2:1.5.0")
    implementation("androidx.camera:camera-lifecycle:1.5.0")
    implementation("androidx.camera:camera-view:1.5.0")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    // Sign in with Google
    implementation("androidx.credentials:credentials:1.5.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.5.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.9.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.10.2")
}

// The local-server test only runs when this is set; Gradle must notice when it changes
tasks.withType<Test>().configureEach {
    inputs.property("localApi", System.getenv("CIM_LOCAL_API") ?: "")
    inputs.property("unconfirmed", System.getenv("CIM_UNCONFIRMED") ?: "")
    testLogging { events("failed", "skipped") }
}
