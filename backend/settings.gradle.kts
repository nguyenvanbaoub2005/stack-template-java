plugins {
	// PC に JDK 25 が無いときは、Gradle が自動でダウンロードする（toolchain の自動用意）
	id("org.gradle.toolchains.foojay-resolver-convention") version "1.0.0"
}

rootProject.name = "backend"
