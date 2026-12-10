package com.dudu.browser

import android.net.Uri
import android.os.ParcelFileDescriptor
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.BaseDataSource
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import java.io.FileInputStream
import java.io.IOException
import java.io.InputStream
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.channels.FileChannel

/**
 * Reads a file that is still downloading: the parts already on the phone come from the file,
 * the parts not there yet straight from the internet (and the download is told to fetch what
 * comes after them first).
 */
@OptIn(UnstableApi::class)
class LiveSource(private val it: DItem) : BaseDataSource(true) {
    class Factory(private val it: DItem) : DataSource.Factory {
        override fun createDataSource(): DataSource = LiveSource(it)
    }

    private var uri: Uri? = null
    private var pos = 0L
    private var left = 0L
    private var channel: FileChannel? = null
    private var pfd: ParcelFileDescriptor? = null
    private var raf: RandomAccessFile? = null
    private var net: okhttp3.Response? = null
    private var netIn: InputStream? = null
    private var netPos = -1L
    private var netEnd = -1L // exclusive

    override fun open(spec: DataSpec): Long {
        uri = spec.uri
        transferInitializing(spec)
        pos = spec.position
        val total = it.total
        if (total <= 0 || pos > total) throw IOException("size")
        left = if (spec.length != C.LENGTH_UNSET.toLong()) minOf(spec.length, total - pos) else total - pos
        openFile()
        transferStarted(spec)
        return left
    }

    private fun openFile() {
        val u = it.uri
        if (u.startsWith("content://")) {
            val p = Downloads.app.contentResolver.openFileDescriptor(Uri.parse(u), "r") ?: throw IOException("file")
            pfd = p
            channel = FileInputStream(p.fileDescriptor).channel
        } else {
            val r = RandomAccessFile(u, "r")
            raf = r
            channel = r.channel
        }
    }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
        if (length == 0) return 0
        if (left <= 0) return C.RESULT_END_OF_INPUT
        val want = minOf(length.toLong(), left).toInt()
        val n: Int
        if (Downloads.hasByte(it, pos)) {
            closeNet()
            val c = it.chunkSize
            val until = when {
                it.status == DStatus.DONE -> it.total
                c > 0 && it.connectionsUsed > 0 -> minOf((pos / c + 1) * c, it.total)
                else -> (it.done - 256 * 1024).coerceAtLeast(pos + 1) // one connection: filled from the start
            }
            val k = minOf(want.toLong(), until - pos).toInt()
            n = channel!!.read(ByteBuffer.wrap(buffer, offset, k), pos)
            if (n <= 0) throw IOException("short file")
        } else {
            if (netIn == null || netPos != pos) openNet()
            val k = minOf(want.toLong(), netEnd - pos).toInt()
            n = netIn!!.read(buffer, offset, k)
            if (n < 0) { closeNet(); throw IOException("closed") }
            netPos += n
            if (netPos >= netEnd) closeNet()
        }
        pos += n
        left -= n
        bytesTransferred(n)
        return n
    }

    private fun openNet() {
        closeNet()
        val end = Downloads.missingUntil(it, pos).coerceAtLeast(pos + 1)
        val req = Net.request(Downloads.src(it), it.headers).header("Range", "bytes=${pos}-${end - 1}").build()
        val r = Net.client.newCall(req).execute()
        if (r.code != 206) { r.close(); throw IOException("HTTP ${r.code}") }
        net = r
        netIn = r.body.byteStream()
        netPos = pos
        netEnd = end
    }

    private fun closeNet() {
        try { net?.close() } catch (e: Exception) { }
        net = null; netIn = null; netPos = -1L
    }

    override fun getUri(): Uri? = uri

    override fun close() {
        closeNet()
        try { channel?.close() } catch (e: Exception) { }
        try { pfd?.close() } catch (e: Exception) { }
        try { raf?.close() } catch (e: Exception) { }
        channel = null; pfd = null; raf = null
        if (uri != null) { uri = null; transferEnded() }
    }
}
