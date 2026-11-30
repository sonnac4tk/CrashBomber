plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// O GitHub Actions passa o número do build (-PversionCode=N) para cada versão nova.
val buildNumber = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
// "Impressão digital" da parte Android: se não mudar, o app só baixa o pacote do jogo (sem reinstalar).
val nativeHash = (project.findProperty("nativeHash") as String?) ?: "dev"

android {
    namespace = "com.crashbomber.game"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.crashbomber.game"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
        buildConfigField("String", "NATIVE_HASH", "\"$nativeHash\"")
    }

    // Assinatura fixa: todas as versões têm a mesma chave, então o app atualiza por cima.
    signingConfigs {
        create("release") {
            storeFile = file("crashbomber-release.jks")
            storePassword = "crashbomber123"
            keyAlias = "crashbomber"
            keyPassword = "crashbomber123"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
        debug {
            signingConfig = signingConfigs.getByName("release")
        }
    }
    buildFeatures {
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    androidResources {
        noCompress += listOf("js", "css", "html")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
