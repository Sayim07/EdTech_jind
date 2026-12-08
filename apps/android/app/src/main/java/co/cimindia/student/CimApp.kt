package co.cimindia.student

import android.app.Application
import co.cimindia.student.platform.Notifications
import co.cimindia.student.platform.Session
import java.io.File

class CimApp : Application() {
    lateinit var session: Session
        private set

    override fun onCreate() {
        super.onCreate()
        Notifications.createChannels(this)
        session = Session(this, BuildConfig.API_URL)
        // A PDF left behind if the app was killed while it was open
        File(cacheDir, "pdf").deleteRecursively()
    }
}
