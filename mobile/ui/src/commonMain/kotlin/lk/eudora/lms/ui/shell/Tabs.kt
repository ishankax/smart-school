package lk.eudora.lms.ui.shell

import lk.eudora.lms.core.domain.Home
import lk.eudora.lms.core.domain.Mode
import lk.eudora.lms.ui.res.*
import org.jetbrains.compose.resources.DrawableResource
import org.jetbrains.compose.resources.StringResource

enum class Tab(val label: StringResource, val icon: DrawableResource) {
    HOME(Res.string.tab_home, Res.drawable.ic_home),
    LEARN(Res.string.tab_learn, Res.drawable.ic_book),
    PRACTICE(Res.string.tab_practice, Res.drawable.ic_check),
    LIBRARY(Res.string.tab_library, Res.drawable.ic_book),
    ME(Res.string.tab_me, Res.drawable.ic_person),
    MESSAGES(Res.string.tab_messages, Res.drawable.ic_chat),
    REPORTS(Res.string.tab_reports, Res.drawable.ic_chart),
    PLANS(Res.string.tab_plans, Res.drawable.ic_star),
    MORE(Res.string.tab_more, Res.drawable.ic_menu),
    TODAY(Res.string.tab_today, Res.drawable.ic_home),
    CLASSES(Res.string.tab_classes, Res.drawable.ic_group),
    CONTENT(Res.string.tab_content, Res.drawable.ic_edit),
    ORG(Res.string.tab_org, Res.drawable.ic_school),
    OVERVIEW(Res.string.tab_overview, Res.drawable.ic_chart),
    MEMBERS(Res.string.tab_members, Res.drawable.ic_group),
    LEARNERS(Res.string.tab_learners, Res.drawable.ic_school),
    QUEUE(Res.string.tab_queue, Res.drawable.ic_check),
    LESSONS(Res.string.tab_lessons, Res.drawable.ic_book),
    // Child mode tiles
    PLAY(Res.string.tab_play, Res.drawable.ic_play),
    STARS(Res.string.tab_stars, Res.drawable.ic_star),
    BOOKS(Res.string.tab_books, Res.drawable.ic_book),
}

/** Navigation per mode and role (app-plan §3.2). At most five, so a bottom bar never overflows. */
fun tabsFor(mode: Mode, home: Home?): List<Tab> = when {
    mode == Mode.CHILD -> listOf(Tab.LEARN, Tab.PLAY, Tab.PRACTICE, Tab.BOOKS, Tab.STARS)
    mode == Mode.STUDENT -> listOf(Tab.HOME, Tab.LEARN, Tab.PRACTICE, Tab.LIBRARY, Tab.ME)
    else -> when (home) {
        Home.TEACHER -> listOf(Tab.TODAY, Tab.CLASSES, Tab.MESSAGES, Tab.CONTENT, Tab.MORE)
        Home.SCHOOL_ADMIN -> listOf(Tab.TODAY, Tab.CLASSES, Tab.MESSAGES, Tab.ORG, Tab.MORE)
        Home.LEADER -> listOf(Tab.OVERVIEW, Tab.MEMBERS, Tab.LEARNERS, Tab.MORE)
        Home.REVIEWER -> listOf(Tab.QUEUE, Tab.LESSONS, Tab.MORE)
        Home.PARENT, null -> listOf(Tab.HOME, Tab.MESSAGES, Tab.REPORTS, Tab.PLANS, Tab.MORE)
    }
}

fun homeLabel(h: Home): StringResource = when (h) {
    Home.TEACHER -> Res.string.home_teacher
    Home.SCHOOL_ADMIN -> Res.string.home_school_admin
    Home.PARENT -> Res.string.home_parent
    Home.LEADER -> Res.string.home_leader
    Home.REVIEWER -> Res.string.home_reviewer
}
