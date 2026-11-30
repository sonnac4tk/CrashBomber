package com.crashbomber.game

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

/**
 * CrashBomber: o jogo roda em HTML5/Canvas (pasta assets/www)
 * dentro de uma WebView em tela cheia.
 */
class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        hideSystemBars()

        // Serve os arquivos de assets/ por https://appassets.androidplatform.net/assets/...
        // para que localStorage (progresso salvo) funcione normalmente.
        // O jogo pode vir de um pacote baixado (atualização leve) ou do próprio APK.
        WebBundle.init(this)
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/www/", WebBundle.PathHandler(this))
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#1b1d22"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = WebView.OVER_SCROLL_NEVER
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    assetLoader.shouldInterceptRequest(request.url)
            }
        }
        webView.addJavascriptInterface(object {
            @JavascriptInterface
            fun getVersion(): String = WebBundle.versionName()

            @JavascriptInterface
            fun checkUpdate() { Updater.check(this@MainActivity, true) }
        }, "AndroidApp")
        setContentView(webView)

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
        } else {
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        }

        // Botão voltar: o jogo decide (fechar ajuda, pausar, voltar de tela...).
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("(window.CB && CB.handleBack) ? CB.handleBack() : false") { result ->
                    if (result != "true") finish()
                }
            }
        })

    }

    /** Recarrega o jogo usando o pacote novo (o progresso salvo fica no mesmo lugar). */
    fun reloadGame() {
        WebBundle.init(this)
        webView.clearCache(true)
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
    }

    private fun hideSystemBars() {
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        super.onPause()
        webView.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        Updater.install(this) // continua a instalação se o usuário acabou de dar a permissão
        Updater.check(this)   // procura versão nova ao abrir e ao voltar para o jogo
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
