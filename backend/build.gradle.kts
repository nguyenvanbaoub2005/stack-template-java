plugins {
	java
	id("org.springframework.boot") version "4.1.1"
	id("io.spring.dependency-management") version "1.1.7"
	id("com.diffplug.spotless") version "8.10.3"
}

group = "com.example"
version = "0.0.1-SNAPSHOT"

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(25)
	}
}

repositories {
	mavenCentral()
}

dependencies {
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	// ログインの土台（Spring Security）
	implementation("org.springframework.boot:spring-boot-starter-security")
	implementation("org.flywaydb:flyway-database-postgresql")
	// OpenAI の公式 SDK（Spring Boot の starter はサポートが終わっているので、SDK を直接使う）
	implementation("com.openai:openai-java:4.75.1")
	developmentOnly("org.springframework.boot:spring-boot-devtools")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

// 書式は google-java-format にそろえる（./gradlew spotlessApply で自動で直す）
// google-java-format の版は Spotless の既定に任せる（1.37.0 を指定すると、Spotless 8.10.3 では動かなかった）
spotless {
	java {
		googleJavaFormat()
	}
}

// ユニットテスト: @Tag("integration") の付いたテストを除く
tasks.test {
	useJUnitPlatform {
		excludeTags("integration")
	}
}

// 統合テスト: Neon の test ブランチ（.env.test）に接続する
val integrationTest = tasks.register<Test>("integrationTest") {
	description = "Neon の test ブランチに接続する統合テストを実行する"
	group = "verification"
	testClassesDirs = sourceSets.test.get().output.classesDirs
	classpath = sourceSets.test.get().runtimeClasspath
	useJUnitPlatform {
		includeTags("integration")
	}
	environment("ENV_FILE", ".env.test")
	shouldRunAfter(tasks.test)
}

// ./gradlew check で、書式・コンパイル・ユニットテスト・統合テストをまとめて実行する
tasks.check {
	dependsOn(integrationTest)
}

// E2E テストや開発で起動するときも、ENV_FILE の指定をアプリに渡す
tasks.named<org.springframework.boot.gradle.tasks.run.BootRun>("bootRun") {
	System.getenv("ENV_FILE")?.let { environment("ENV_FILE", it) }
}
