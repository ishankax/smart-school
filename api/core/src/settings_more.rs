//! Settings added 13 Dec 2026 so the Owner runs everything from the admin panel after launch: the public website
//! (tracking IDs, verification codes, banner, contacts, sections), emails, feature switches, security limits,
//! payments, support and limits. Keys under `site.` are PUBLIC (served by /api/public/site): never put a secret there.
use super::settings::{Kind, SettingDef};
use crate::can::Role;
use serde_json::{json, Value};

struct B { key: String, kind: Kind, default: Value, options: Vec<Value>, min: Option<i64>, max: Option<i64>, school: bool, group: &'static str }

fn mk(b: B, en: &'static str, si: &'static str, hen: &'static str, hsi: &'static str) -> SettingDef {
    let editors = if b.school { vec![Role::PlatformAdmin, Role::SchoolAdmin] } else { vec![Role::PlatformAdmin] };
    SettingDef { key: b.key, kind: b.kind, default: b.default, options: b.options, min: b.min, max: b.max, editors, group: b.group,
        label_en: en, label_si: si, help_en: hen, help_si: hsi }
}
fn bool_(key: &str, d: bool, school: bool, group: &'static str) -> B { B { key: key.into(), kind: Kind::Bool, default: json!(d), options: vec![], min: None, max: None, school, group } }
fn str_(key: &str, d: &str, group: &'static str) -> B { B { key: key.into(), kind: Kind::Str, default: json!(d), options: vec![], min: None, max: None, school: false, group } }
fn int_(key: &str, d: i64, min: i64, max: i64, group: &'static str) -> B { B { key: key.into(), kind: Kind::Int, default: json!(d), options: vec![], min: Some(min), max: Some(max), school: false, group } }
fn enum_(key: &str, d: &str, opts: &[&str], group: &'static str) -> B { B { key: key.into(), kind: Kind::Enum, default: json!(d), options: opts.iter().map(|o| json!(o)).collect(), min: None, max: None, school: false, group } }

/// Email kinds an admin can switch off platform-wide (reset codes and security mail can never be switched off).
pub const MAIL_KINDS: &[(&str, &str, &str)] = &[
    ("welcome", "Welcome email", "පිළිගැනීමේ ඊමේල්"), ("child_linked", "Child linked by another parent", "වෙනත් දෙමාපියෙක් දරුවා සම්බන්ධ කළ විට"),
    ("join_request", "Join requests to school admins", "පාසල් පාලකයින්ට බැඳීමේ ඉල්ලීම්"), ("join_approved", "Join request approved", "බැඳීමේ ඉල්ලීම අනුමතයි"),
    ("join_refused", "Join request refused", "බැඳීමේ ඉල්ලීම ප්‍රතික්ෂේපයි"), ("role_granted", "Role given", "භූමිකාවක් ලැබුණු විට"),
    ("slip_received", "Bank slip received", "බැංකු රිසිට්පත ලැබුණු විට"), ("slip_approved", "Bank slip approved", "බැංකු රිසිට්පත අනුමතයි"),
    ("slip_rejected", "Bank slip rejected", "බැංකු රිසිට්පත ප්‍රතික්ෂේපයි"), ("plan_expiring", "Plan ending reminders", "සැලසුම අවසන් වීමේ මතක් කිරීම්"),
    ("weekly_report", "Weekly reports to parents", "දෙමාපියන්ට සතිපතා වාර්තා"), ("account_deleted", "Account deleted", "ගිණුම මැකූ විට"),
    ("admin_digest", "Daily admin digest", "දෛනික පාලක සාරාංශය"),
];

/// Parts of the app a platform admin (or a school, for its own people) can switch off. The app hides them; the
/// API refuses their routes when switched off platform-wide (`feature_for_path`).
pub const FEATURES: &[(&str, &str, &str)] = &[
    ("library", "Library and reader", "පුස්තකාලය සහ කියවනය"), ("lessons", "Lessons", "පාඩම්"), ("videos", "Lesson videos", "පාඩම් වීඩියෝ"),
    ("games", "Games", "ක්‍රීඩා"), ("practice", "Practice questions", "පුහුණු ප්‍රශ්න"), ("mock", "Mock exams", "ආදර්ශ විභාග"),
    ("labs", "Labs and practicals", "විද්‍යාගාර සහ ප්‍රායෝගික"), ("maps", "Maps and globe", "සිතියම් සහ ගෝලය"), ("pictures", "Picture sets", "පින්තූර එකතු"),
    ("tree", "Knowledge tree", "දැනුම් ගස"), ("smartboard", "Smart board and remote", "ස්මාර්ට් පුවරුව සහ දුරස්ථ පාලකය"),
    ("tools", "Classroom tools", "පන්ති මෙවලම්"), ("ask", "Ask a question", "ප්‍රශ්නයක් අසන්න"), ("messages", "Parent and teacher messages", "දෙමාපිය සහ ගුරු පණිවිඩ"),
    ("notices", "Class notices", "පන්ති දැන්වීම්"), ("attendance", "Attendance register", "පැමිණීමේ ලේඛනය"), ("records", "Record book", "වාර්තා පොත"),
    ("assessment", "Competency levels and term marks", "නිපුණතා මට්ටම් සහ වාර ලකුණු"), ("groups", "Groups and tasks", "කණ්ඩායම් සහ කාර්යයන්"),
    ("reports", "Term reports", "වාර වාර්තා"), ("scores", "Stars, levels and scores", "තරු, මට්ටම් සහ ලකුණු"), ("profiles", "Student profiles and health notes", "සිසු පැතිකඩ සහ සෞඛ්‍ය සටහන්"),
    ("pay", "Paid plans and bank slips", "ගෙවීම් සැලසුම් සහ බැංකු රිසිට්පත්"), ("childAccounts", "Parents make child accounts", "දෙමාපියන් ළමා ගිණුම් සාදයි"),
];

/// API path prefix -> feature key, for the platform-wide switch-off.
pub fn feature_for_path(path: &str) -> Option<&'static str> {
    const MAP: &[(&str, &str)] = &[
        ("/api/library", "library"), ("/api/progress", "library"), ("/api/units", "lessons"), ("/api/scores", "scores"),
        ("/api/practice", "practice"), ("/api/mock", "mock"), ("/api/ask", "ask"), ("/api/rooms", "smartboard"),
        ("/api/pay", "pay"), ("/api/practicals", "labs"),
    ];
    MAP.iter().find(|(p, _)| path == *p || path.starts_with(&format!("{p}/"))).map(|(_, f)| *f)
}

pub fn more() -> Vec<SettingDef> {
    let mut r = vec![
        // ---- Public website: analytics and verification (public values) ----
        mk(str_("site.analytics.cfBeacon", "", "site"), "Cloudflare Web Analytics token", "Cloudflare Web Analytics ටෝකනය", "From Cloudflare > Web Analytics. No cookies; counts visits.", "Cloudflare > Web Analytics වෙතින්. කුකී නැත."),
        mk(str_("site.analytics.ga4", "", "site"), "Google Analytics 4 ID (G-...)", "Google Analytics 4 ID (G-...)", "Loads only after a visitor accepts cookies, public site only.", "අමුත්තා කුකී පිළිගත් පසු පමණි, පොදු අඩවියේ පමණි."),
        mk(str_("site.analytics.gtm", "", "site"), "Google Tag Manager ID (GTM-...)", "Google Tag Manager ID (GTM-...)", "Optional. Loads after consent.", "අවශ්‍ය නම් පමණි. අවසරයෙන් පසු."),
        mk(str_("site.analytics.googleAds", "", "site"), "Google Ads conversion ID (AW-...)", "Google Ads පරිවර්තන ID (AW-...)", "For ad campaign conversions. Loads after consent.", "දැන්වීම් ප්‍රචාරණ සඳහා. අවසරයෙන් පසු."),
        mk(str_("site.analytics.metaPixel", "", "site"), "Meta (Facebook) Pixel ID", "Meta (Facebook) Pixel ID", "Numbers only. Loads after consent.", "අංක පමණි. අවසරයෙන් පසු."),
        mk(str_("site.analytics.bingUet", "", "site"), "Microsoft Ads (Bing) UET tag ID", "Microsoft Ads (Bing) UET ID", "Loads after consent.", "අවසරයෙන් පසු."),
        mk(str_("site.analytics.clarity", "", "site"), "Microsoft Clarity project ID", "Microsoft Clarity ID", "Loads after consent.", "අවසරයෙන් පසු."),
        mk(str_("site.analytics.tiktok", "", "site"), "TikTok Pixel ID", "TikTok Pixel ID", "Loads after consent.", "අවසරයෙන් පසු."),
        mk(str_("site.analytics.linkedin", "", "site"), "LinkedIn Insight partner ID", "LinkedIn Insight ID", "Loads after consent.", "අවසරයෙන් පසු."),
        mk(str_("site.verify.google", "", "site"), "Google Search Console code", "Google Search Console කේතය", "The content of the google-site-verification meta tag.", "google-site-verification meta ටැගයේ අගය."),
        mk(str_("site.verify.googleFile", "", "site"), "Google verification file name", "Google තහවුරු ගොනු නම", "For the HTML file method, e.g. google1234abcd.html.", "HTML ගොනු ක්‍රමය සඳහා, උදා: google1234abcd.html."),
        mk(str_("site.verify.bing", "", "site"), "Bing Webmaster code (msvalidate.01)", "Bing Webmaster කේතය", "The content of the msvalidate.01 meta tag.", "msvalidate.01 meta ටැගයේ අගය."),
        mk(str_("site.verify.bingXml", "", "site"), "Bing BingSiteAuth.xml user code", "Bing BingSiteAuth.xml කේතය", "For the XML file method.", "XML ගොනු ක්‍රමය සඳහා."),
        mk(str_("site.verify.facebook", "", "site"), "Facebook domain verification code", "Facebook වසම් තහවුරු කේතය", "facebook-domain-verification meta tag.", "facebook-domain-verification meta ටැගය."),
        mk(str_("site.verify.yandex", "", "site"), "Yandex verification code", "Yandex තහවුරු කේතය", "yandex-verification meta tag.", "yandex-verification meta ටැගය."),
        mk(str_("site.verify.pinterest", "", "site"), "Pinterest verification code", "Pinterest තහවුරු කේතය", "p:domain_verify meta tag.", "p:domain_verify meta ටැගය."),
        mk(bool_("site.consent.required", true, false, "site"), "Ask before cookie tags", "කුකී ටැග් වලට පෙර අවසර ඉල්ලන්න", "On: marketing tags load only after Accept. Keep on (PDPA).", "සක්‍රියයි: පිළිගත් පසු පමණි. සක්‍රියව තබන්න (PDPA)."),
        // ---- Public website: announcement banner and maintenance ----
        mk(bool_("site.banner.enabled", false, false, "site"), "Announcement banner", "නිවේදන තීරුව", "A strip at the top of every public page.", "සෑම පොදු පිටුවකම ඉහළින් තීරුවක්."),
        mk(str_("site.banner.si", "", "site"), "Banner text (Sinhala)", "තීරු පාඨය (සිංහල)", "", ""),
        mk(str_("site.banner.en", "", "site"), "Banner text (English)", "තීරු පාඨය (ඉංග්‍රීසි)", "", ""),
        mk(str_("site.banner.ta", "", "site"), "Banner text (Tamil)", "තීරු පාඨය (දෙමළ)", "", ""),
        mk(str_("site.banner.link", "", "site"), "Banner link", "තීරු සබැඳිය", "Optional https:// link.", "අවශ්‍ය නම් https:// සබැඳියක්."),
        mk(enum_("site.banner.tone", "info", &["info", "success", "warning"], "site"), "Banner colour", "තීරු වර්ණය", "", ""),
        mk(bool_("site.maintenance.enabled", false, false, "site"), "Maintenance notice", "නඩත්තු දැනුම්දීම", "Shows a notice on the website and in the app. Nothing is switched off.", "අඩවියේ සහ ඇප් එකේ දැනුම්දීමක්. කිසිවක් අක්‍රිය නොවේ."),
        mk(str_("site.maintenance.message", "", "site"), "Maintenance message", "නඩත්තු පණිවිඩය", "", ""),
        // ---- Public website: contacts and social ----
        mk(str_("site.contact.whatsapp", "", "site"), "WhatsApp number (94...)", "WhatsApp අංකය (94...)", "Shows a WhatsApp chat button. International format, digits only.", "WhatsApp බොත්තමක් පෙන්වයි. ජාත්‍යන්තර ආකෘතියෙන්, අංක පමණි."),
        mk(str_("site.contact.phone", "", "site"), "Phone number", "දුරකථන අංකය", "Shown on the contact page.", "සම්බන්ධතා පිටුවේ පෙන්වයි."),
        mk(str_("site.contact.hours", "", "site"), "Support hours", "සහාය වේලාවන්", "e.g. Mon to Fri, 9am to 5pm.", "උදා: සඳුදා සිට සිකුරාදා, පෙ.ව. 9 සිට ප.ව. 5."),
        mk(str_("site.contact.address", "", "site"), "Postal address", "තැපැල් ලිපිනය", "", ""),
        mk(str_("site.social.facebook", "", "site"), "Facebook page link", "Facebook පිටු සබැඳිය", "", ""),
        mk(str_("site.social.youtube", "", "site"), "YouTube channel link", "YouTube නාලිකා සබැඳිය", "", ""),
        mk(str_("site.social.tiktok", "", "site"), "TikTok link", "TikTok සබැඳිය", "", ""),
        mk(str_("site.social.instagram", "", "site"), "Instagram link", "Instagram සබැඳිය", "", ""),
        mk(str_("site.social.linkedin", "", "site"), "LinkedIn link", "LinkedIn සබැඳිය", "", ""),
        mk(str_("site.social.x", "", "site"), "X (Twitter) link", "X (Twitter) සබැඳිය", "", ""),
        mk(str_("site.social.whatsappChannel", "", "site"), "WhatsApp channel link", "WhatsApp නාලිකා සබැඳිය", "", ""),
        mk(str_("site.app.playStore", "", "site"), "Google Play link", "Google Play සබැඳිය", "Shows a Get it on Google Play button when set.", "සකසා ඇත්නම් Google Play බොත්තමක් පෙන්වයි."),
        // ---- Public website: sections ----
        mk(bool_("site.home.tour", true, false, "site"), "Home: scroll tour", "මුල් පිටුව: අනුචලන චාරිකාව", "", ""),
        mk(bool_("site.home.stats", true, false, "site"), "Home: numbers strip", "මුල් පිටුව: සංඛ්‍යා තීරුව", "", ""),
        mk(bool_("site.home.blog", true, false, "site"), "Home: latest guides", "මුල් පිටුව: නවතම මාර්ගෝපදේශ", "", ""),
        mk(bool_("site.home.faq", true, false, "site"), "Home: questions", "මුල් පිටුව: ප්‍රශ්න", "", ""),
        mk(bool_("site.home.catalogue", true, false, "site"), "Home: syllabus strip", "මුල් පිටුව: විෂය නිර්දේශ තීරුව", "", ""),
        mk(bool_("site.learn.enabled", true, false, "site"), "Open syllabus and library pages", "විවෘත විෂය නිර්දේශ සහ පුස්තකාල පිටු", "Off: /learn pages send visitors to sign in.", "අක්‍රියයි: /learn පිටු ඇතුළු වීමට යවයි."),
        mk(bool_("site.learn.docTitles", true, false, "site"), "Show document titles publicly", "ලේඛන මාතෘකා ප්‍රසිද්ධියේ පෙන්වන්න", "", ""),
        mk(bool_("site.learn.paperTitles", true, false, "site"), "Show paper titles publicly", "ප්‍රශ්න පත්‍ර මාතෘකා ප්‍රසිද්ධියේ පෙන්වන්න", "", ""),
        mk(bool_("site.learn.videoThumbs", true, false, "site"), "Show video thumbnails publicly", "වීඩියෝ සිඟිති රූප ප්‍රසිද්ධියේ පෙන්වන්න", "", ""),
        mk(bool_("site.search.index", true, false, "site"), "Let search engines index the site", "සෙවුම් යන්ත්‍රවලට අඩවිය සුචිගත කිරීමට ඉඩ දෙන්න", "Off: robots noindex on catalogue pages.", "අක්‍රියයි: නාමාවලි පිටුවල noindex."),
        // ---- Sign-up ----
        mk(bool_("signup.parentOpen", true, false, "signup"), "Parents can sign up", "දෙමාපියන්ට ලියාපදිංචි විය හැක", "Off: only existing accounts can sign in.", "අක්‍රියයි: පවතින ගිණුම්වලට පමණි."),
        mk(bool_("signup.emailRequired", false, false, "signup"), "Email required at sign-up", "ලියාපදිංචියේදී ඊමේල් අනිවාර්යයි", "Off: a phone number is enough.", "අක්‍රියයි: දුරකථන අංකය ප්‍රමාණවත්."),
        mk(int_("signup.maxChildrenPerParent", 6, 1, 20, "signup"), "Children per parent", "දෙමාපියෙකුට දරුවන්", "Most child accounts one parent can make.", "එක් දෙමාපියෙකුට සෑදිය හැකි උපරිම ළමා ගිණුම්."),
        // ---- Email ----
        mk(bool_("notify.enabled", true, false, "mail"), "Send emails", "ඊමේල් යවන්න", "Off: no emails at all except password codes.", "අක්‍රියයි: මුරපද කේත හැර කිසිදු ඊමේල් නැත."),
        mk(str_("notify.fromName", "Smart School", "mail"), "Sender name", "යවන්නාගේ නම", "Name shown as the sender.", "යවන්නා ලෙස පෙන්වන නම."),
        mk(str_("notify.digestTo", "", "mail"), "Daily digest to", "දෛනික සාරාංශය යවන්නේ", "Empty: the admin address set for the Worker.", "හිස් නම්: Worker හි පාලක ලිපිනය."),
        mk(enum_("notify.weeklyDay", "sun", &["mon", "tue", "wed", "thu", "fri", "sat", "sun"], "mail"), "Weekly report day", "සතිපතා වාර්තා දිනය", "", ""),
        mk(int_("notify.planReminderDays", 7, 1, 30, "mail"), "Plan reminder days before end", "සැලසුම අවසානයට පෙර මතක් කරන දින", "", ""),
        mk(int_("notify.newSignInGapMinutes", 10, 0, 1440, "mail"), "New sign-in email gap (minutes)", "නව පිවිසීම් ඊමේල් පරතරය (මිනිත්තු)", "", ""),
        mk(int_("notify.logDays", 180, 30, 730, "mail"), "Keep email log (days)", "ඊමේල් ලොග් තබන දින", "", ""),
        // ---- Security (used by Phase 0 controls) ----
        mk(int_("security.login.maxFails", 10, 3, 30, "security"), "Wrong sign-ins before lock", "අගුළු දැමීමට පෙර වැරදි පිවිසීම්", "Per account.", "ගිණුමකට."),
        mk(int_("security.login.lockMinutes", 15, 1, 1440, "security"), "Lock time (minutes)", "අගුළු කාලය (මිනිත්තු)", "", ""),
        mk(int_("security.login.perIpPerHour", 200, 20, 5000, "security"), "Wrong sign-ins per network per hour", "ජාලයකට පැයකට වැරදි පිවිසුම්", "Mobile networks share addresses: keep this high.", "ජංගම ජාල ලිපින බෙදා ගනී: මෙය ඉහළින් තබන්න."),
        mk(int_("security.session.days", 60, 1, 365, "security"), "Adult session length (days)", "වැඩිහිටි සැසි කාලය (දින)", "", ""),
        mk(int_("security.session.childDays", 90, 1, 365, "security"), "Child session length (days)", "ළමා සැසි කාලය (දින)", "Children stay signed in longer on family devices.", "පවුලේ උපාංගවල ළමුන් වැඩි කලක් පිවිසී සිටී."),
        mk(int_("security.session.idleDays", 30, 1, 365, "security"), "Sign out after idle days", "අක්‍රිය දින පසු ඉවත් වන්න", "", ""),
        mk(int_("security.password.minLength", 8, 6, 64, "security"), "Shortest password", "කෙටිම මුරපදය", "", ""),
        mk(int_("security.reset.perHour", 5, 1, 50, "security"), "Reset codes per account per hour", "පැයකට ගිණුමකට යළි සැකසීමේ කේත", "", ""),
        mk(int_("security.signup.perIpPerHour", 100, 5, 5000, "security"), "Sign-ups per network per hour", "ජාලයකට පැයකට ලියාපදිංචි", "Mobile networks and school labs share addresses: keep this high.", "ජංගම ජාල සහ පාසල් විද්‍යාගාර ලිපින බෙදා ගනී: මෙය ඉහළින් තබන්න."),
        mk(int_("security.write.perUserPerMinute", 120, 10, 2000, "security"), "Writes per user per minute", "පරිශීලකයෙකුට මිනිත්තුවකට ලිවීම්", "Above this, requests wait (429).", "මෙයට වැඩි නම් ඉල්ලීම් රැඳේ (429)."),
        mk(bool_("security.newDeviceEmail", true, false, "security"), "Email on new-device sign-in", "නව උපාංග පිවිසීමේ ඊමේල්", "", ""),
        mk(bool_("security.auditPublic", false, false, "security"), "Log public page errors", "පොදු පිටු දෝෂ ලොග් කරන්න", "", ""),
        // ---- Content ----
        mk(bool_("content.aiLabel", true, false, "content"), "Label AI-drafted lessons", "AI කෙටුම්පත් පාඩම් සලකුණු කරන්න", "Adults see an AI label on drafted lessons.", "වැඩිහිටියන්ට AI සලකුණක් පෙනේ."),
        mk(int_("content.practiceRound", 10, 5, 30, "content"), "Questions per practice round", "පුහුණු වටයකට ප්‍රශ්න", "", ""),
        mk(bool_("content.showMissedRound", true, true, "content"), "Offer the 'missed' round", "'වැරදුණු' වටය පෙන්වන්න", "", ""),
        mk(bool_("content.videosForChildren", true, true, "content"), "Children can watch videos", "ළමුන්ට වීඩියෝ නැරඹිය හැක", "", ""),
        mk(bool_("content.readAloud", true, true, "content"), "Read-aloud in child mode", "ළමා ආකාරයේ හඬින් කියවීම", "", ""),
        // ---- Payments ----
        mk(int_("pay.slipMaxMB", 5, 1, 20, "pay"), "Largest slip photo (MB)", "විශාලතම රිසිට්පත් ඡායාරූපය (MB)", "", ""),
        mk(str_("pay.instructions.si", "", "pay"), "Payment instructions (Sinhala)", "ගෙවීම් උපදෙස් (සිංහල)", "", ""),
        mk(str_("pay.instructions.en", "", "pay"), "Payment instructions (English)", "ගෙවීම් උපදෙස් (ඉංග්‍රීසි)", "", ""),
        mk(str_("pay.instructions.ta", "", "pay"), "Payment instructions (Tamil)", "ගෙවීම් උපදෙස් (දෙමළ)", "", ""),
        mk(int_("pay.approveTargetHours", 24, 1, 168, "pay"), "Slip check target (hours)", "රිසිට්පත් පරීක්ෂා ඉලක්කය (පැය)", "Shown to parents as the usual wait.", "සාමාන්‍ය රැඳීම ලෙස දෙමාපියන්ට පෙන්වයි."),
        // ---- Support and limits ----
        mk(str_("support.email", "support@eschool.edu.lk", "support"), "Support email", "සහාය ඊමේල්", "", ""),
        mk(str_("support.whatsapp", "", "support"), "Support WhatsApp (94...)", "සහාය WhatsApp (94...)", "", ""),
        mk(str_("support.note", "", "support"), "Note on the help page", "උදව් පිටුවේ සටහන", "", ""),
        mk(int_("limits.uploadMaxMB", 25, 1, 100, "limits"), "Largest upload (MB)", "විශාලතම උඩුගත කිරීම (MB)", "", ""),
        mk(int_("limits.messagesPerDay", 50, 1, 1000, "limits"), "Messages per adult per day", "දිනකට වැඩිහිටියෙකුට පණිවිඩ", "", ""),
        mk(int_("limits.questionsPerDay", 20, 0, 500, "limits"), "Ask-a-question per child per day", "දිනකට ළමයෙකුට ප්‍රශ්න", "", ""),
        mk(str_("app.android.updateMessage", "", "app"), "Update message in the app", "ඇප් එකේ යාවත්කාලීන පණිවිඩය", "", ""),
    ];
    for (k, en, si) in MAIL_KINDS {
        r.push(mk(bool_(&format!("notify.kind.{k}"), true, false, "mail"), en, si, "Off: this email is never sent.", "අක්‍රියයි: මෙම ඊමේල් කිසිවිටෙක නොයවයි."));
    }
    for (k, en, si) in FEATURES {
        r.push(mk(bool_(&format!("features.{k}"), true, true, "features"), en, si, "Off: hidden in the app (platform-wide off also blocks it in the API).", "අක්‍රියයි: ඇප් එකේ සැඟවේ."));
    }
    r
}

/// The public website config: every `site.` key with its value (no secrets live there).
pub fn public_site(values: &serde_json::Map<String, Value>) -> serde_json::Map<String, Value> {
    values.iter().filter(|(k, _)| k.starts_with("site.") || k.starts_with("support.")).map(|(k, v)| (k.clone(), v.clone())).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::{registry, resolve, validate};
    #[test]
    fn more_than_a_hundred_admin_settings() {
        let n = registry().len();
        assert!(n >= 130, "only {n} settings");
        let mut keys: Vec<_> = registry().into_iter().map(|d| d.key).collect();
        keys.sort();
        let before = keys.len();
        keys.dedup();
        assert_eq!(before, keys.len(), "duplicate setting keys");
    }
    #[test]
    fn public_config_has_only_site_and_support_keys() {
        let all = resolve(&[1], &[]);
        let p = public_site(&all);
        assert!(p.contains_key("site.analytics.ga4") && p.contains_key("support.email"));
        assert!(p.keys().all(|k| k.starts_with("site.") || k.starts_with("support.")));
        assert!(!p.keys().any(|k| k.contains("bankDetails") || k.starts_with("security.")));
    }
    #[test]
    fn feature_paths() {
        assert_eq!(feature_for_path("/api/practice/subjects"), Some("practice"));
        assert_eq!(feature_for_path("/api/pay/orders"), Some("pay"));
        assert_eq!(feature_for_path("/api/library"), Some("library"));
        assert_eq!(feature_for_path("/api/libraryx"), None);
        assert_eq!(feature_for_path("/api/auth/login"), None);
        assert!(validate("features.games", &json!(false)).is_none());
        assert!(validate("security.password.minLength", &json!(3)).is_some());
    }
}
