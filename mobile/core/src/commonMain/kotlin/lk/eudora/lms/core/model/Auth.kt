package lk.eudora.lms.core.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** `User` as the API sends it (auth.rs USER_COLS): snake_case keys. */
@Serializable
data class User(
    val id: Long,
    val name: String,
    val username: String? = null,
    val email: String? = null,
    val phone: String? = null,
    val lang: String,
    val grade: Int? = null,
    @SerialName("secret_kind") val secretKind: String,
    @SerialName("is_platform_admin") val isPlatformAdmin: Int = 0,
    val avatar: String? = null,
    val theme: String? = null,
) {
    val isChild: Boolean get() = secretKind == "pin"
}

/** One row of `GET /api/me` memberships (camelCase keys). */
@Serializable
data class Membership(
    val id: Long,
    val orgId: Long,
    val role: String,
    val scope: String,
    val status: String,
    val orgName: String? = null,
    val orgType: String? = null,
)

@Serializable
data class Me(val user: User, val memberships: List<Membership> = emptyList(), val children: List<User> = emptyList())

/** Login, register, switch and refresh answer. `expiresAt` arrives with backend change B3. */
@Serializable
data class SignedIn(val user: User? = null, val token: String, val expiresAt: Long? = null)

@Serializable
data class DeviceAccount(val id: Long, val name: String, val kind: String)

@Serializable
data class DeviceAccounts(val accounts: List<DeviceAccount> = emptyList())

@Serializable
data class LoginBody(val identifier: String, val secret: String)

@Serializable
data class RegisterBody(
    val name: String,
    val email: String? = null,
    val phone: String? = null,
    val password: String,
    val lang: String,
    val intent: String,
)

@Serializable
data class SwitchBody(val userId: Long, val secret: String? = null)

@Serializable
data class ResetStartBody(val identifier: String)

@Serializable
data class ResetFinishBody(val identifier: String, val code: String, val password: String)

/** `GET /api/v1/app/config` (backend change B2). */
@Serializable
data class AppConfig(
    val platform: String,
    val minVersionCode: Int = 0,
    val latestVersionCode: Int = 0,
    val updateUrl: String = "",
    val serverTime: Long? = null,
)

@Serializable
data class OrgSettings(val values: kotlinx.serialization.json.JsonObject = kotlinx.serialization.json.JsonObject(emptyMap()))

@Serializable
data class DeleteBody(val password: String)

/** `POST /api/me/delete` answer (B8): ids of the children deleted with the adult. */
@Serializable
data class Deleted(val deleted: Boolean, val children: List<Long> = emptyList())
