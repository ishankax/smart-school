package lk.eudora.lms.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import lk.eudora.lms.ui.AppPlatform
import lk.eudora.lms.ui.AppRoot
import org.koin.android.ext.android.inject

class MainActivity : ComponentActivity() {
    private val platform: AppPlatform by inject()

    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        (platform as? AndroidPlatform)?.pinLanguage()
        setContent { AppRoot(platform) }
    }
}
