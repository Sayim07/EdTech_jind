package co.cimindia.student.platform

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import co.cimindia.student.data.ApiException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential

/**
 * Android's own "Sign in with Google" sheet. `context` must be the activity's.
 * Returns the token to send to our server, or null when the person closed the sheet.
 */
suspend fun googleToken(context: Context, clientId: String): String? {
    val request = GetCredentialRequest.Builder().addCredentialOption(GetSignInWithGoogleOption.Builder(clientId).build()).build()
    val credential = try {
        CredentialManager.create(context).getCredential(context, request).credential
    } catch (e: GetCredentialCancellationException) {
        return null
    } catch (e: GetCredentialException) {
        throw ApiException("Google sign-in did not work on this phone. Use your email and password.", "auth/google", 0)
    }
    if (credential !is CustomCredential || credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
        throw ApiException("Google sign-in did not work. Try again.", "auth/google", 0)
    }
    return GoogleIdTokenCredential.createFrom(credential.data).idToken
}
