package co.cimindia.student.core

import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * The password never leaves the phone. The server receives this key instead, worked out exactly
 * as the website does it (packages/cim-cloud/src/auth.ts):
 * PBKDF2-HMAC-SHA256, salt "cimindia:<lowercased email>", 210000 rounds, 32 bytes, hex.
 *
 * Written out by hand because Android's built-in PBKDF2WithHmacSHA256 needs Android 8.
 */
object PasswordKey {
    const val ITERATIONS = 210_000

    fun derive(email: String, password: String): String {
        require(password.isNotEmpty()) { "Enter your password." }
        val salt = "cimindia:${email.trim().lowercase()}".toByteArray(Charsets.UTF_8)
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(password.toByteArray(Charsets.UTF_8), "HmacSHA256"))

        // 32 bytes is exactly one SHA-256 block, so only block number 1 is needed
        mac.update(salt)
        mac.update(byteArrayOf(0, 0, 0, 1))
        var u = mac.doFinal()
        val out = u.copyOf()
        for (round in 1 until ITERATIONS) {
            u = mac.doFinal(u)
            for (i in out.indices) out[i] = (out[i].toInt() xor u[i].toInt()).toByte()
        }
        return out.joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }
}
