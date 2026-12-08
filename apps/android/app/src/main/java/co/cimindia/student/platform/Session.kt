package co.cimindia.student.platform

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import co.cimindia.student.data.Login
import co.cimindia.student.data.Repo
import co.cimindia.student.data.User
import co.cimindia.student.data.Api
import co.cimindia.student.data.ApiException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Small values encrypted with a key that never leaves the phone's Android Keystore. */
private class SecureStore(context: Context) {
    private val prefs = context.getSharedPreferences("cim_session", Context.MODE_PRIVATE)
    private val alias = "cim_session_key"

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        generator.init(
            KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build(),
        )
        return generator.generateKey()
    }

    fun put(name: String, value: String?) {
        if (value == null) {
            prefs.edit().remove(name).apply()
            return
        }
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key())
            val sealed = cipher.iv + cipher.doFinal(value.toByteArray())
            prefs.edit().putString(name, Base64.encodeToString(sealed, Base64.NO_WRAP)).apply()
        } catch (e: Exception) {
            // Never fall back to plain text: the login then lasts only while the app is open
            prefs.edit().remove(name).apply()
        }
    }

    fun get(name: String): String? = try {
        prefs.getString(name, null)?.let {
            val sealed = Base64.decode(it, Base64.NO_WRAP)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, sealed, 0, 12))
            String(cipher.doFinal(sealed, 12, sealed.size - 12))
        }
    } catch (e: Exception) {
        null
    }
}

/** Who is logged in, and the connection to the server that carries their login. */
class Session(context: Context, apiUrl: String) {
    private val app = context.applicationContext
    private val store = SecureStore(context)

    @Volatile
    private var token: String? = store.get("token")

    private val _user = MutableStateFlow(if (token == null) null else savedUser())
    val user: StateFlow<User?> = _user

    private val saved = DiskCache(app)

    val repo = Repo(Api(apiUrl, { token }, ::forget, saved))

    private fun savedUser(): User? = try {
        store.get("user")?.let { User.from(Json.parseToJsonElement(it) as JsonObject) }
    } catch (e: Exception) {
        null
    }

    fun begin(login: Login) {
        saved.clear()
        token = login.token
        store.put("token", login.token)
        update(login.user)
        if (!login.user.mustVerify) Background.start(app)
    }

    fun update(user: User) {
        store.put("user", user.toJson().toString())
        _user.value = user
    }

    /** Removes the login from this phone. */
    fun forget() {
        Background.stop(app)
        saved.clear()
        token = null
        store.put("token", null)
        store.put("user", null)
        _user.value = null
    }

    /** Checks the saved login once the app opens. Offline, the saved details are kept. */
    suspend fun refresh() {
        if (token == null) return
        try {
            val fresh = repo.me()
            if (fresh == null) {
                forget()
            } else {
                update(fresh)
                if (!fresh.mustVerify) Background.start(app)
            }
        } catch (e: ApiException) {
            // 401 has already signed out; anything else is tried again next time
        }
    }

    suspend fun logOut() {
        try {
            repo.logOut()
        } catch (e: ApiException) {
            // Offline: the phone still forgets the login
        }
        forget()
    }
}
