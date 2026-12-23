package com.familya.kids

import android.content.Context
import android.content.Intent
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import android.system.StructPollfd
import android.util.Log
import com.familya.core.Lang
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.FileDescriptor
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.util.concurrent.SynchronousQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import okhttp3.Dns as Names

/**
 * The website filter. It is a VPN that never leaves the phone: only questions for the address of a site pass through it, nothing that is
 * read or written there. Unsuitable sites get no address.
 */
class Filter : VpnService() {
    private var run: Run? = null

    override fun onStartCommand(i: Intent?, flags: Int, startId: Int): Int {
        val k = kids.brain.kid
        if (k == null || !k.policy.web.on || !kids.brain.paired) {
            close()
            stopSelf()
            return START_NOT_STICKY
        }
        if (run == null) open()
        return START_STICKY
    }
    private fun open() {
        val b = Builder().setSession(Lang.wrap(this).getString(R.string.app_name)).addAddress(ME, 30).addDnsServer(SERVER).addRoute(SERVER, 32).setMtu(8000).allowFamily(OsConstants.AF_INET6)
        // apps that ask a public server directly are answered here as well
        for (a in PUBLIC) b.addRoute(a, 32)
        // this app must reach its own server even when the filter has trouble
        runCatching { b.addDisallowedApplication(packageName) }
        if (Build.VERSION.SDK_INT >= 29) b.setMetered(false)
        val tun = runCatching { b.establish() }.onFailure { Log.w("Familya", "filter", it) }.getOrNull()
        failed = tun == null
        if (tun == null) return stopSelf()
        run = Run(tun).also { it.start() }
        on = true
    }
    private fun close() {
        run?.end()
        run = null
        on = false
    }

    /** Another VPN took over or someone switched this one off; the next look reports it. */
    override fun onRevoke() {
        close()
        stopSelf()
        Keeper.look(this)
    }
    override fun onDestroy() {
        close()
        super.onDestroy()
    }

    /** Reads the questions from the phone and writes the answers back. */
    private inner class Run(private val tun: ParcelFileDescriptor) : Thread("filter") {
        private val fd: FileDescriptor = tun.fileDescriptor
        private val bell = Os.pipe() // wakes the reader when the filter ends
        private val pool = ThreadPoolExecutor(2, 24, 30, TimeUnit.SECONDS, SynchronousQueue(), { r -> Thread(r, "filter-ask").apply { isDaemon = true } }, ThreadPoolExecutor.DiscardPolicy())

        override fun run() {
            val b = ByteArray(32_767)
            val wait = arrayOf(StructPollfd().also { it.fd = fd; it.events = OsConstants.POLLIN.toShort() }, StructPollfd().also { it.fd = bell[0]; it.events = OsConstants.POLLIN.toShort() })
            try {
                while (true) {
                    try {
                        Os.poll(wait, -1)
                    } catch (e: ErrnoException) {
                        if (e.errno == OsConstants.EINTR) continue else throw e
                    }
                    if (wait[1].revents.toInt() != 0) break
                    if (wait[0].revents.toInt() == 0) continue
                    val n = Os.read(fd, b, 0, b.size)
                    if (n <= 0) continue
                    val p = Dns.open(b, n)
                    if (p == null) Dns.refuse(b, n)?.let(::write)
                    else if (p.to == 53) pool.execute { runCatching { asker.answer(p.data) }.getOrNull()?.let { write(Dns.wrap(p, it)) } }
                }
            } catch (e: Exception) {
                Log.i("Familya", "filter ended: ${e.message}")
            }
            pool.shutdownNow()
            runCatching { tun.close() }
            bell.forEach { runCatching { Os.close(it) } }
        }
        private fun write(b: ByteArray) {
            synchronized(tun) { runCatching { Os.write(fd, b, 0, b.size) } }
        }
        fun end() {
            runCatching { Os.write(bell[1], byteArrayOf(1), 0, 1) }
        }
    }

    companion object {
        private const val ME = "10.93.171.1"
        private const val SERVER = "10.93.171.2"
        private val PUBLIC = listOf("8.8.8.8", "8.8.4.4", "1.1.1.1", "1.0.0.1", "9.9.9.9", "149.112.112.112", "208.67.222.222", "208.67.220.220", "94.140.14.14", "94.140.15.15", "76.76.2.0", "76.76.10.0", "185.228.168.9", "185.228.169.9", "4.2.2.1", "4.2.2.2")

        @Volatile var on = false
            private set
        @Volatile var failed = false
            private set
        private val asker = Asker()

        /** Starts, renews or ends the filter as the rules say. */
        fun follow(c: Context) {
            val k = c.kids.brain.kid
            val want = k != null && c.kids.brain.paired && k.policy.web.on
            if (want) asker.rules(Sites(k!!.policy.web), k.policy.web.hashCode())
            if (want == on || (want && runCatching { VpnService.prepare(c) }.getOrDefault(Intent()) != null)) return
            runCatching { c.startService(Intent(c, Filter::class.java)) }.onFailure { Log.i("Familya", "filter: ${it.javaClass.simpleName}") }
        }

        /** The phone changed its network: old connections would only wait for nothing. */
        fun fresh() = asker.fresh()
    }
}

/** Finds the answers: from the rules, from memory, or from the family server. */
class Asker(private val web: (host: String, m: ByteArray) -> ByteArray? = lines::web, private val plain: (server: String, m: ByteArray) -> ByteArray? = lines::plain, private val now: () -> Long = System::currentTimeMillis) {
    private class Kept(val m: ByteArray, val until: Long)

    @Volatile private var sites: Sites? = null
    private var mark = 0
    private val memory = object : LinkedHashMap<String, Kept>(256, .75f, true) {
        override fun removeEldestEntry(e: MutableMap.MutableEntry<String, Kept>?) = size > 800
    }

    /** After the web way failed, the plain way is taken for a minute without trying the other one first. */
    @Volatile private var rest = 0L

    fun rules(s: Sites, mark: Int) {
        if (mark == this.mark && sites != null) return
        this.mark = mark
        sites = s
        synchronized(memory) { memory.clear() }
    }
    fun fresh() {
        rest = 0
    }

    fun answer(m: ByteArray): ByteArray? {
        val q = Dns.query(m) ?: return null
        return when (val fate = sites?.fate(q.name) ?: Fate.Family) {
            Fate.Block -> Dns.empty(m, q, 3)
            is Fate.Safe -> {
                if (q.type != Dns.A && q.type != Dns.AAAA) return Dns.empty(m, q, 0)
                val r = look(Dns.ask(fate.to, q.type), "${fate.to}/${q.type}", true)?.let(Dns::records) ?: return Dns.empty(m, q, 2)
                Dns.answer(m, q, r.filter { it.type == q.type })
            }
            else -> {
                val r = look(m, "${q.name}/${q.type}/$fate", fate == Fate.Family) ?: return Dns.empty(m, q, 2)
                // the family server answers 0.0.0.0 for an unsuitable site; "no such site" is understood faster
                val a = Dns.records(r)?.filter { it.type == Dns.A || it.type == Dns.AAAA }.orEmpty()
                if (a.isNotEmpty() && a.all { x -> x.data.all { it.toInt() == 0 } }) Dns.empty(m, q, 3) else r
            }
        }
    }
    private fun look(m: ByteArray, key: String, family: Boolean): ByteArray? {
        val t = now()
        synchronized(memory) { memory[key]?.takeIf { it.until > t } }?.let { return Dns.withId(it.m, m) }
        val r = ask(m, family) ?: return null
        val life = Dns.records(r)?.minOfOrNull { it.ttl }
        if (Dns.code(r) == 0 && life != null) synchronized(memory) { memory[key] = Kept(r, t + life.coerceIn(20, 1800) * 1000L) }
        return r
    }
    private fun ask(m: ByteArray, family: Boolean): ByteArray? {
        fun good(r: ByteArray?) = r?.takeIf { it.size > 12 && Dns.code(it).let { c -> c == 0 || c == 3 } }?.let { Dns.withId(it, m) }
        if (now() >= rest) {
            good(web(if (family) FAMILY else OPEN, m))?.let { return it }
            rest = now() + 60_000
        }
        for (s in if (family) listOf("1.1.1.3", "185.228.168.168", "1.0.0.3") else listOf("1.1.1.1", "8.8.8.8")) good(plain(s, m))?.let { return it }
        rest = 0
        return null
    }

    private companion object {
        const val FAMILY = "family.cloudflare-dns.com"
        const val OPEN = "cloudflare-dns.com"
    }
}

private val lines = Lines()

/** The two ways to a server: inside the encrypted web, or the plain old way. This app stands outside the filter, so both go straight out. */
private class Lines {
    private val type = "application/dns-message".toMediaType()
    private val http by lazy {
        OkHttpClient.Builder().connectTimeout(4, TimeUnit.SECONDS).readTimeout(4, TimeUnit.SECONDS).callTimeout(6, TimeUnit.SECONDS).dns(object : Names {
            override fun lookup(hostname: String): List<InetAddress> =
                runCatching { Names.SYSTEM.lookup(hostname) }.getOrElse { (if (hostname.startsWith("family")) listOf("1.1.1.3", "1.0.0.3") else listOf("1.1.1.1", "1.0.0.1")).map(InetAddress::getByName) }
        }).build()
    }
    fun web(host: String, m: ByteArray): ByteArray? = runCatching {
        http.newCall(Request.Builder().url("https://$host/dns-query").post(m.toRequestBody(type)).header("accept", "application/dns-message").build()).execute().use { if (it.code == 200) it.body?.bytes() else null }
    }.getOrNull()
    fun plain(server: String, m: ByteArray): ByteArray? = runCatching {
        DatagramSocket().use { s ->
            s.soTimeout = 2500
            s.connect(InetAddress.getByName(server), 53)
            s.send(DatagramPacket(m, m.size))
            val b = ByteArray(4096)
            val p = DatagramPacket(b, b.size)
            do s.receive(p) while (p.length < 12 || b[0] != m[0] || b[1] != m[1])
            b.copyOf(p.length)
        }
    }.getOrNull()
}
