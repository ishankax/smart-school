package lk.eudora.lms.core

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import lk.eudora.lms.core.domain.Home
import lk.eudora.lms.core.domain.Mode
import lk.eudora.lms.core.domain.Role
import lk.eudora.lms.core.domain.resolveProfile
import lk.eudora.lms.core.domain.viewAsChoices
import lk.eudora.lms.core.domain.viewedAs
import lk.eudora.lms.core.model.Me
import lk.eudora.lms.core.model.Membership
import lk.eudora.lms.core.model.User
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue

class RolesTest {
    private fun user(pin: Boolean, grade: Int? = null) = User(1, "N", lang = "si", grade = grade, secretKind = if (pin) "pin" else "password")
    private fun m(org: Long, role: String, status: String = "active") = Membership(1, org, role, "own", status)

    @Test
    fun childModeFollowsSetting() {
        assertEquals(Mode.CHILD, resolveProfile(Me(user(true, 2)), null).mode)
        assertEquals(Mode.STUDENT, resolveProfile(Me(user(true, 3)), null).mode)
        val s = JsonObject(mapOf("ui.childModeGrades" to JsonArray(listOf(JsonPrimitive(1), JsonPrimitive(2), JsonPrimitive(3)))))
        assertEquals(Mode.CHILD, resolveProfile(Me(user(true, 3)), s).mode)
    }

    @Test
    fun teacherWhoIsAlsoParentGetsBothHomes() {
        val p = resolveProfile(Me(user(false), listOf(m(1, "parent"), m(12, "teacher"), m(9, "school_admin", "pending"))), null)
        assertEquals(listOf(Home.TEACHER, Home.PARENT), p.homes)
        assertEquals(setOf(Role.PARENT, Role.TEACHER), p.roles)
        assertEquals(12, p.settingsOrg)
    }

    @Test
    fun newAdultStartsAsParentAndUsesPlatformSettings() {
        val p = resolveProfile(Me(user(false)), null)
        assertEquals(listOf(Home.PARENT), p.homes)
        assertEquals(1, p.settingsOrg)
    }

    @Test
    fun viewAsIsForAdminsOnlyAndKeepsTheirAccount() {
        val parent = Me(user(false), listOf(m(5, "parent")))
        assertEquals(emptyList(), viewAsChoices(parent))
        assertEquals(parent, parent.viewedAs("teacher"))
        val school = Me(user(false), listOf(m(5, "school_admin")))
        assertTrue("teacher" in viewAsChoices(school) && "reviewer" !in viewAsChoices(school))
        val kid = school.viewedAs("student:1")
        assertEquals(Mode.CHILD, resolveProfile(kid, null).mode)
        assertEquals(5, kid.memberships.single().orgId)
        val admin = Me(user(false).copy(isPlatformAdmin = 1), emptyList())
        assertEquals(Mode.STUDENT, resolveProfile(admin.viewedAs("student:5"), null).mode)
        assertEquals(listOf(Home.REVIEWER), resolveProfile(admin.viewedAs("reviewer"), null).homes)
        assertEquals(1, admin.viewedAs("reviewer").user.id)
    }
}
