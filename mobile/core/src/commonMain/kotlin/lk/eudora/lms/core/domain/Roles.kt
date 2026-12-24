package lk.eudora.lms.core.domain

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonPrimitive
import lk.eudora.lms.core.model.Me
import lk.eudora.lms.core.model.Membership

/** Membership roles (core/can.rs Role), in the order the "Acting as" chip lists them. */
enum class Role(val key: String) {
    TEACHER("teacher"),
    SCHOOL_ADMIN("school_admin"),
    PARENT("parent"),
    PRINCIPAL("principal"),
    ZONAL_OFFICER("zonal_officer"),
    REVIEWER("reviewer"),
    STUDENT("student"),
    PLATFORM_ADMIN("platform_admin");

    companion object {
        fun of(key: String): Role? = entries.firstOrNull { it.key == key }
    }
}

enum class Mode { CHILD, STUDENT, ADULT }

/** Which navigation an adult account gets for one of its roles (app-plan §3.2). */
enum class Home { PARENT, TEACHER, SCHOOL_ADMIN, LEADER, REVIEWER }

data class Profile(val mode: Mode, val roles: Set<Role>, val homes: List<Home>, val settingsOrg: Long)

const val PLATFORM_ORG = 1L

/** Same rules as the web client (public/app.js:16-45). */
fun resolveProfile(me: Me, settings: JsonObject?): Profile {
    val active = me.memberships.filter { it.status == "active" }
    val roles = active.mapNotNull { Role.of(it.role) }.toMutableSet()
    if (me.user.isPlatformAdmin == 1) roles += Role.PLATFORM_ADMIN
    val settingsOrg = active.map { it.orgId }.filter { it != PLATFORM_ORG }.minOrNull() ?: PLATFORM_ORG
    val mode = when {
        !me.user.isChild -> Mode.ADULT
        me.user.grade != null && me.user.grade in childModeGrades(settings) -> Mode.CHILD
        else -> Mode.STUDENT
    }
    val homes = buildList {
        if (Role.TEACHER in roles) add(Home.TEACHER)
        if (Role.SCHOOL_ADMIN in roles) add(Home.SCHOOL_ADMIN)
        if (Role.PARENT in roles || me.children.isNotEmpty()) add(Home.PARENT)
        if (Role.PRINCIPAL in roles || Role.ZONAL_OFFICER in roles) add(Home.LEADER)
        if (Role.REVIEWER in roles) add(Home.REVIEWER)
        // A new adult with no membership yet (or only platform admin) still needs somewhere to start.
        if (isEmpty() && mode == Mode.ADULT) add(Home.PARENT)
    }
    return Profile(mode, roles, homes, settingsOrg)
}

fun childModeGrades(settings: JsonObject?): List<Int> =
    (settings?.get("ui.childModeGrades") as? JsonArray)?.mapNotNull { it.jsonPrimitive.intOrNull } ?: listOf(1, 2)

/** A boolean feature flag from org settings, with its registry default when unset. */
fun JsonObject?.flag(key: String, default: Boolean): Boolean =
    this?.get(key)?.jsonPrimitive?.content?.toBooleanStrictOrNull() ?: default

/**
 * "View as" for admins (same rule as the website): the screens of another role, with the admin's own account, so
 * every call is still the admin's. Platform admins pick any role; school admins pick student, parent or teacher.
 * Choices: "student:<grade>" or a role key.
 */
fun viewAsChoices(me: Me): List<String> {
    val base = listOf("student:1", "student:3", "student:5", "student:8", "student:11", "parent", "teacher")
    return when {
        me.user.isPlatformAdmin == 1 -> base + listOf("school_admin", "principal", "zonal_officer", "reviewer")
        me.memberships.any { it.role == "school_admin" && it.status == "active" } -> base
        else -> emptyList()
    }
}

fun Me.viewedAs(choice: String): Me {
    if (choice !in viewAsChoices(this)) return this
    val role = choice.substringBefore(':')
    val student = role == "student"
    val school = memberships.firstOrNull { it.role == "school_admin" && it.status == "active" }
    val u = user.copy(isPlatformAdmin = 0, secretKind = if (student) "pin" else "password",
        grade = if (student) choice.substringAfter(':').toIntOrNull() ?: 3 else null)
    val m = Membership(0, school?.orgId ?: PLATFORM_ORG, role, "own", "active", school?.orgName ?: "Smart School")
    return copy(user = u, memberships = listOf(m), children = if (role == "parent") children else emptyList())
}
