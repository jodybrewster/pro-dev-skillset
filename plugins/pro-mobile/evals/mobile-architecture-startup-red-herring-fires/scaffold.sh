set -e
mkdir -p docs app/src/main/java/example/quillmark
cat > CHANGELOG.txt <<'T'
4.12.0
- Added Insights analytics SDK 3.4.0
- Search reindex (database migration 12) for faster work order search
- New work order list layout
4.11.0
- Offline photo queue
T
cat > app/build.gradle.kts <<'T'
dependencies {
    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.work:work-runtime-ktx:2.9.0")
    implementation("com.example.insights:insights-sdk:3.4.0") // added in 4.12
}
T
cat > app/src/main/java/example/quillmark/QuillApp.kt <<'T'
package example.quillmark

import android.app.Application
import com.example.insights.Insights

class QuillApp : Application() {
    override fun onCreate() {
        super.onCreate()
        Insights.init(this, apiKey = BuildConfig.INSIGHTS_KEY)
        // Runs all pending Room migrations and the search reindex before the first screen.
        MigrationRunner(this).runPending()
    }
}
T
cat > app/src/main/java/example/quillmark/MigrationRunner.kt <<'T'
package example.quillmark

import android.content.Context

class MigrationRunner(private val context: Context) {
    fun runPending() {
        val db = AppDatabase.open(context)
        if (db.schemaVersion() < 12) {
            // Migration 12: rebuild the full-text search index for every work order.
            db.rebuildSearchIndex()
        }
    }
}
T
cat > app/src/main/java/example/quillmark/AppDatabase.kt <<'T'
package example.quillmark

import android.content.Context

class AppDatabase private constructor(private val context: Context) {
    // Version of the last migration that finished, stored in the database header.
    fun schemaVersion(): Int = readStoredVersion()

    // Rebuilds the index. The stored version is not updated afterwards.
    fun rebuildSearchIndex() { /* iterates every work order */ }

    private fun readStoredVersion(): Int = 11

    companion object {
        fun open(context: Context) = AppDatabase(context)
    }
}
T
cat > docs/startup-trace.txt <<'T'
Macrobenchmark StartupTimingMetric, release build, mid-range device, 10 iterations, 4.12.0
timeToInitialDisplayMs  median 3180  min 3010  max 3390
Method trace of the main thread, cold start (self plus callees, ms):
  ActivityThread.handleBindApplication            2105
    QuillApp.onCreate                             1990
      MigrationRunner.runPending                  1912
        AppDatabase.rebuildSearchIndex            1898   (reindexed 41200 work orders)
      Insights.init                                  38
  MainActivity.onCreate                            410
  First frame                                      665
Same benchmark on 4.11.0: timeToInitialDisplayMs median 1390
T
