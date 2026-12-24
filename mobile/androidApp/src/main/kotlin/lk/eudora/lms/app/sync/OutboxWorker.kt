package lk.eudora.lms.app.sync

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import lk.eudora.lms.core.sync.Blocked
import lk.eudora.lms.core.sync.Outbox
import org.koin.core.context.GlobalContext
import java.util.concurrent.TimeUnit

/**
 * Sends queued writes (registers, marks, messages, pages read) with the app closed (app-plan §5.2, part 7).
 * WorkManager runs it once the phone has a network; WAITING (a transient error or a retry time not yet due) asks
 * WorkManager to retry with backoff. Signed out or upgrade needed: nothing more to do until the user opens the app.
 */
class OutboxWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val outbox = GlobalContext.get().get<Outbox>()
        var again = false
        for (id in outbox.accountsWithWork()) {
            val r = try { outbox.drain(id) } catch (_: Exception) { again = true; continue }
            if (r.blocked == Blocked.WAITING) again = true
        }
        return if (again) Result.retry() else Result.success()
    }

    companion object {
        private val online = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        /** A send as soon as there is a network, plus a check every hour for anything left. */
        fun schedule(ctx: Context) {
            val wm = WorkManager.getInstance(ctx)
            wm.enqueueUniqueWork("outbox-now", ExistingWorkPolicy.REPLACE,
                OneTimeWorkRequestBuilder<OutboxWorker>().setConstraints(online).build())
            wm.enqueueUniquePeriodicWork("outbox-hourly", ExistingPeriodicWorkPolicy.KEEP,
                PeriodicWorkRequestBuilder<OutboxWorker>(1, TimeUnit.HOURS).setConstraints(online).build())
        }
    }
}
