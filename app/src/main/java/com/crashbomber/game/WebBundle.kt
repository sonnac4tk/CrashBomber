package com.crashbomber.game

import android.content.Context
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest
import java.util.zip.ZipInputStream

/**
 * Atualização "leve": o jogo em si (HTML/JS/imagens/sons da pasta www) pode ser baixado
 * como um pacote .zip e passa a ser usado no lugar do que veio dentro do APK.
 * Assim, mudanças só no jogo não precisam reinstalar o app.
 * Só mudanças na parte Android (Kotlin, permissões...) exigem um APK novo.
 */
object WebBundle {
    private const val PREFS = "web_bundle"

    /** Pasta do pacote em uso (null = usa o que veio no APK). */
    @Volatile var activeDir: File? = null
        private set
    var activeVersion = 0
        private set

    private fun root(ctx: Context) = File(ctx.filesDir, "web")
    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Versão do jogo que está rodando agora. */
    fun versionCode() = maxOf(BuildConfig.VERSION_CODE, activeVersion)
    fun versionName() = "1.0.${versionCode()}"
    fun pendingVersion(ctx: Context) = prefs(ctx).getInt("pending", 0)

    /** Ativa o pacote pendente (se houver) e escolhe qual pasta servir. Chamar antes de carregar a página. */
    fun init(ctx: Context) {
        val p = prefs(ctx)
        val pend = p.getInt("pending", 0)
        if (pend > 0 && File(root(ctx), "v$pend/index.html").isFile) p.edit().putInt("active", pend).remove("pending").apply()
        val act = p.getInt("active", 0)
        val dir = File(root(ctx), "v$act")
        if (act > BuildConfig.VERSION_CODE && File(dir, "index.html").isFile) {
            activeDir = dir; activeVersion = act
        } else {
            activeDir = null; activeVersion = 0   // o APK já é mais novo que o pacote baixado
        }
        // apaga pacotes velhos
        val keep = setOf("v$act", "v${p.getInt("pending", 0)}")
        root(ctx).listFiles()?.forEach { if (it.name !in keep || activeDir == null && it.name == "v$act") it.deleteRecursively() }
    }

    /** Descompacta o .zip baixado e deixa pronto para a próxima abertura (ou para aplicar agora). */
    fun install(ctx: Context, zip: File, version: Int, sha256: String) {
        if (sha256.isNotEmpty() && !sha256(zip).equals(sha256, ignoreCase = true)) throw IllegalStateException("arquivo corrompido")
        val tmp = File(root(ctx), "v$version.tmp").apply { deleteRecursively(); mkdirs() }
        val base = tmp.canonicalPath + File.separator
        ZipInputStream(zip.inputStream().buffered()).use { zin ->
            while (true) {
                val e = zin.nextEntry ?: break
                val out = File(tmp, e.name)
                if (!out.canonicalPath.startsWith(base)) throw SecurityException("caminho inválido no zip")
                if (e.isDirectory) out.mkdirs() else { out.parentFile?.mkdirs(); out.outputStream().use { zin.copyTo(it) } }
            }
        }
        if (!File(tmp, "index.html").isFile) { tmp.deleteRecursively(); throw IllegalStateException("pacote sem index.html") }
        val dest = File(root(ctx), "v$version")
        dest.deleteRecursively()
        if (!tmp.renameTo(dest)) throw IllegalStateException("não deu pra salvar o pacote")
        prefs(ctx).edit().putInt("pending", version).apply()
    }

    private fun sha256(f: File): String {
        val md = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { i -> val buf = ByteArray(65536); while (true) { val n = i.read(buf); if (n < 0) break; md.update(buf, 0, n) } }
        return md.digest().joinToString("") { "%02x".format(it) }
    }

    /** Serve /assets/www/... do pacote baixado; se não tiver, do APK. */
    class PathHandler(ctx: Context) : WebViewAssetLoader.PathHandler {
        private val assets = WebViewAssetLoader.AssetsPathHandler(ctx)
        override fun handle(path: String): WebResourceResponse? {
            val dir = activeDir
            if (dir != null) {
                val f = File(dir, path)
                if (f.isFile && f.canonicalPath.startsWith(dir.canonicalPath + File.separator)) {
                    return WebResourceResponse(mime(path), null, FileInputStream(f))
                }
            }
            return assets.handle("www/$path")
        }

        private fun mime(p: String): String = when (p.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html"
            "js" -> "application/javascript"
            "css" -> "text/css"
            "json" -> "application/json"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "gif" -> "image/gif"
            "webp" -> "image/webp"
            "svg" -> "image/svg+xml"
            "ogg" -> "audio/ogg"
            "mp3" -> "audio/mpeg"
            "wav" -> "audio/wav"
            "woff2" -> "font/woff2"
            "woff" -> "font/woff"
            "ttf" -> "font/ttf"
            else -> "application/octet-stream"
        }
    }
}
