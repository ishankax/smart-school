package lk.eudora.lms.core.net

import io.ktor.http.HttpMethod
import lk.eudora.lms.core.model.AppConfig
import lk.eudora.lms.core.model.DeleteBody
import lk.eudora.lms.core.model.Deleted
import lk.eudora.lms.core.model.DeviceAccounts
import lk.eudora.lms.core.model.LoginBody
import lk.eudora.lms.core.model.Me
import lk.eudora.lms.core.model.RegisterBody
import lk.eudora.lms.core.model.ResetFinishBody
import lk.eudora.lms.core.model.ResetStartBody
import lk.eudora.lms.core.model.SignedIn
import lk.eudora.lms.core.model.SwitchBody

/** Auth and device endpoints (brief §2.2 "Auth and device", backend-changes B2, B3, B7). */
class AuthApi(private val api: ApiClient) {
    suspend fun login(identifier: String, secret: String): SignedIn =
        api.call(ApiRequest(HttpMethod.Post, "auth/login", body = body(LoginBody(identifier, secret))))

    suspend fun register(b: RegisterBody): SignedIn =
        api.call(ApiRequest(HttpMethod.Post, "auth/register", body = body(b)))

    suspend fun logout(token: String) {
        api.send(ApiRequest(HttpMethod.Post, "auth/logout", token = token)).orThrow()
    }

    suspend fun me(token: String): Me = api.call(ApiRequest(HttpMethod.Get, "me", token = token))

    suspend fun switch(token: String?, userId: Long, secret: String? = null): SignedIn =
        api.call(ApiRequest(HttpMethod.Post, "device/switch", token = token, body = body(SwitchBody(userId, secret))))

    suspend fun deviceAccounts(): DeviceAccounts = api.call(ApiRequest(HttpMethod.Get, "device/accounts"))

    suspend fun refresh(token: String): SignedIn = api.call(ApiRequest(HttpMethod.Post, "auth/refresh", token = token))

    suspend fun resetStart(identifier: String) {
        api.send(ApiRequest(HttpMethod.Post, "auth/reset/start", body = body(ResetStartBody(identifier)))).orThrow()
    }

    suspend fun resetFinish(identifier: String, code: String, password: String): SignedIn =
        api.call(ApiRequest(HttpMethod.Post, "auth/reset/finish", body = body(ResetFinishBody(identifier, code, password))))

    /** B8: deletes the signed-in adult and the PIN children only they are linked to. */
    suspend fun deleteMe(token: String, password: String): Deleted =
        api.call(ApiRequest(HttpMethod.Post, "me/delete", token = token, body = body(DeleteBody(password))))

    /** B8: a linked parent deletes a PIN child's account. */
    suspend fun deleteChild(token: String, childId: Long) {
        api.send(ApiRequest(HttpMethod.Post, "users/$childId/delete", token = token)).orThrow()
    }

    suspend fun appConfig(platform: String): AppConfig =
        api.call(ApiRequest(HttpMethod.Get, "app/config?platform=$platform"))
}
