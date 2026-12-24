package lk.eudora.lms.app.labs

import android.annotation.SuppressLint
import android.content.Intent
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView

// The only web views in the app (decision D1): labs/games from eschool.edu.lk/play.html and the YouTube embed
// player. Anything outside those hosts opens in the browser instead.
private val HOSTS = setOf("eschool.edu.lk", "files.eschool.edu.lk", "www.youtube-nocookie.com", "www.youtube.com", "phet.colorado.edu")

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebPane(url: String, sid: String? = null) = AndroidView(modifier = Modifier.fillMaxSize(), factory = { ctx ->
    // Board mode and the remote run as the signed-in teacher: the app's token becomes the site's session cookie,
    // for eschool.edu.lk only, and is removed again when the pane closes.
    CookieManager.getInstance().setCookie(SITE, if (sid != null) "sid=$sid; Path=/; Secure; HttpOnly; SameSite=Lax" else EXPIRED)
    WebView(ctx).apply {
        settings.javaScriptEnabled = true // the labs and the player are JavaScript
        settings.domStorageEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = false
        webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                if (req.url.host in HOSTS) return false
                ctx.startActivity(Intent(Intent.ACTION_VIEW, req.url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return true
            }
        }
        loadUrl(url)
    }
}, onRelease = {
    it.destroy()
    CookieManager.getInstance().apply { setCookie(SITE, EXPIRED); flush() }
})

private const val SITE = "https://eschool.edu.lk"
private const val EXPIRED = "sid=; Path=/; Secure; HttpOnly; Max-Age=0"
