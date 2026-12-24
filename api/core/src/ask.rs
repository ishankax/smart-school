//! "Ask me more": turns a child's question into search words and picks the book sentences that answer it.
//! The answer is always sentences copied from library pages (never generated text), so a child only sees
//! reviewed book content.

use crate::ident::search_key;

pub const QUESTION_MAX: usize = 200;
pub const MAX_WORDS: usize = 5;

/// Question words and fillers in English, Sinhala and Tamil that say nothing about the topic.
const STOP: &[&str] = &[
    "what", "is", "are", "was", "were", "the", "a", "an", "of", "to", "why", "how", "where", "who", "whom", "when",
    "which", "do", "does", "did", "in", "on", "at", "for", "and", "or", "it", "its", "this", "that", "these", "those",
    "can", "could", "we", "you", "i", "me", "my", "our", "about", "tell", "more", "please", "there", "they", "them",
    "be", "with", "from", "many", "much", "some", "any", "have", "has", "give", "explain", "mean", "means",
    "මොකක්ද", "මොනවාද", "මොනවද", "ඇයි", "කොහෙද", "කවුද", "කොහොමද", "කීයද", "කියන්නේ", "කියන්න", "යනු", "මට",
    "ගැන", "මොකද", "කුමක්ද", "කුමන", "කොපමණද", "ද", "සහ", "හා", "එක", "මේ", "ඒ",
    "ඇති", "වන්නේ", "වෙන්නේ", "වේ", "විය", "ඇත", "නිසා", "සඳහා", "වැනි", "නම්", "කරන්නේ", "කරයි",
    "என்ன", "ஏன்", "எங்கே", "யார்", "எப்படி", "எத்தனை", "பற்றி", "சொல்லுங்கள்", "என்றால்", "எது", "ஒரு", "இது", "அது",
    "உள்ளது", "இருக்கும்", "ஆகும்", "என்று", "மற்றும்",
];

/// Up to MAX_WORDS distinct topic words (search_key form, two or more characters), in question order.
pub fn keywords(question: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    for w in search_key(question).split(' ') {
        if w.chars().count() >= 2 && !STOP.contains(&w) && !out.iter().any(|x| x == w) {
            out.push(w.to_string());
        }
    }
    out.truncate(MAX_WORDS);
    out
}

/// Sinhala case and number endings, longest first ("අලියාට" -> "අලි", "ශාකවලට" -> "ශාක").
const SI_ENDINGS: &[&str] = &["යන්ගේ", "යාගේ", "වලට", "වලින්", "යාට", "යින්", "යන්", "වල", "යෝ", "යා", "ගේ", "ට", "ය"];

/// Match form of a keyword: an English plural loses its final "s" so "plants" finds "plant"; a Sinhala word
/// loses its case ending so "අලියා" finds "අලින්". At least two letters stay. Tamil endings append to the
/// stem, so a Tamil word already matches its other forms as a prefix.
pub fn stem(word: &str) -> &str {
    if word.is_ascii() {
        return if word.len() > 3 && word.ends_with('s') && !word.ends_with("ss") { &word[..word.len() - 1] } else { word };
    }
    for e in SI_ENDINGS {
        if let Some(rest) = word.strip_suffix(e) {
            if rest.chars().count() >= 2 {
                return rest;
            }
        }
    }
    word
}

/// True when some word of `key` (a search_key) is `word`'s stem with an ending. English allows only common endings
/// ("grow" finds "grows", not "hot" in "hotel"); Sinhala and Tamil allow any ending, as their suffixes vary widely.
fn has_word(key: &str, word: &str) -> bool {
    let st = stem(word);
    key.split(' ').any(|t| match t.strip_prefix(st) {
        Some(rest) => !st.is_ascii() || ["", "s", "es", "ed", "ing", "er"].contains(&rest),
        None => false,
    })
}

/// Sentences of a page: text ending in . ! ? । or ෴ (line breaks join lines), spaces collapsed, 12 to 300 characters.
pub fn sentences(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut flush = |cur: &mut String| {
        let t = cur.trim();
        // "(cid:N)" is a glyph the PDF text layer could not map: the sentence is garbled.
        // "//" marks song and rhyme lines in the guides: not an answer.
        if (12..=300).contains(&t.chars().count()) && !t.contains("(cid:") && !t.contains("//") {
            out.push(t.to_string());
        }
        cur.clear();
    };
    for c in text.chars() {
        // PDF text breaks lines mid-sentence, so a line break is just a space.
        cur.push(if c == '\n' || c == '\r' { ' ' } else { c });
        if ".!?।෴".contains(c) {
            let joined = cur.split_whitespace().collect::<Vec<_>>().join(" ");
            cur = joined;
            flush(&mut cur);
        }
    }
    // Text after the last full stop is a heading, list or scrap, not a sentence.
    out
}

/// One picked sentence: which page (index into the input) it came from and its text.
#[derive(Debug, PartialEq)]
pub struct Pick {
    pub page: usize,
    pub text: String,
}

/// How many of the keywords a sentence must hold: both of two or more, else the one.
pub fn needed(words: &[String]) -> usize {
    words.len().min(2)
}

/// The best sentence of each page, for up to `n` pages, best first. A sentence must hold at least `min` distinct
/// keywords; more keywords rank higher, ties go to rarer words (a word counts 1 / the number of candidate
/// sentences holding it), then page order. A sentence already picked from an earlier page is skipped.
pub fn best_sentences(pages: &[&str], words: &[String], n: usize, min: usize) -> Vec<Pick> {
    let mut cands: Vec<(Vec<bool>, Pick)> = Vec::new();
    for (i, page) in pages.iter().enumerate() {
        for text in sentences(page) {
            let key = search_key(&text);
            let hit: Vec<bool> = words.iter().map(|w| has_word(&key, w)).collect();
            if hit.iter().filter(|h| **h).count() >= min.max(1) && !cands.iter().any(|(_, p)| p.text == text) {
                cands.push((hit, Pick { page: i, text }));
            }
        }
    }
    let df: Vec<f64> = (0..words.len()).map(|j| cands.iter().filter(|(h, _)| h[j]).count().max(1) as f64).collect();
    let mut scored: Vec<(usize, f64, Pick)> = cands
        .into_iter()
        .map(|(h, p)| {
            let weight = h.iter().zip(&df).filter(|(x, _)| **x).map(|(_, d)| 1.0 / d).sum();
            (h.iter().filter(|x| **x).count(), weight, p)
        })
        .collect();
    // stable sort: equal scores keep page order
    scored.sort_by(|a, b| b.0.cmp(&a.0).then(b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal)));
    let mut out: Vec<Pick> = Vec::new();
    for (_, _, p) in scored {
        if out.len() < n && !out.iter().any(|o| o.page == p.page) {
            out.push(p);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keywords_drop_question_words_and_keep_order() {
        assert_eq!(keywords("Why do elephants live in forests?"), vec!["elephants", "live", "forests"]);
        assert_eq!(keywords("අලියා මොකක්ද කන්නේ?"), vec!["අලියා", "කන්නේ"]);
        assert_eq!(keywords("யானை என்ன சாப்பிடும்?"), vec!["யானை", "சாப்பிடும்"]);
    }

    #[test]
    fn keywords_are_distinct_and_capped() {
        assert_eq!(keywords("rain rain RAIN"), vec!["rain"]);
        assert_eq!(keywords("one two three four five six seven").len(), MAX_WORDS);
        assert!(keywords("what is it?").is_empty());
    }

    #[test]
    fn sentences_split_on_stops_and_lines_and_drop_scraps() {
        let s = sentences("Elephants eat grass. Do they drink water?\nYes they drink a lot of water every day! ok.");
        assert_eq!(s, vec!["Elephants eat grass.", "Do they drink water?", "Yes they drink a lot of water every day!"]);
        assert_eq!(sentences("අලියා තණකොළ කයි. ඌ වතුර බොනවා."), vec!["අලියා තණකොළ කයි.", "ඌ වතුර බොනවා."]);
    }

    #[test]
    fn line_breaks_join_wrapped_lines_and_unfinished_scraps_are_dropped() {
        assert_eq!(sentences("Plants need\nwater and sun.\nglow grow go grey"), vec!["Plants need water and sun."]);
        assert_eq!(sentences("ගෝනා, අලියා,"), Vec::<String>::new());
        assert_eq!(sentences("Water (cid:51) is clean. Water is clean."), vec!["Water is clean."]);
    }

    #[test]
    fn best_sentences_rank_by_distinct_keywords_then_page_order() {
        let pages = ["Rain falls from clouds. Plants need water.", "Clouds bring rain to the hills. The sun is hot today."];
        let words = keywords("Where does rain come from clouds?");
        let got = best_sentences(&pages, &words, 2, 1);
        assert_eq!(got, vec![
            Pick { page: 0, text: "Rain falls from clouds.".into() },
            Pick { page: 1, text: "Clouds bring rain to the hills.".into() },
        ]);
    }

    #[test]
    fn keywords_match_at_word_starts_only_and_plurals_meet_singulars() {
        let pages = ["A photo of the beach.", "The plant grows in the sun."];
        assert!(best_sentences(&pages[..1], &keywords("hot"), 3, 1).is_empty());
        assert_eq!(best_sentences(&pages, &keywords("plants"), 3, 1), vec![Pick { page: 1, text: "The plant grows in the sun.".into() }]);
        assert_eq!(best_sentences(&["අලින් කැලයේ ජීවත් වෙති."], &keywords("අලි"), 3, 1).len(), 1);
    }

    #[test]
    fn rarer_words_win_when_coverage_ties() {
        // "water" is in every sentence, "buffalo" only in one: the buffalo sentence answers the question.
        let pages = ["Fish live in water. Ducks swim in water. The buffalo lies in water."];
        let got = best_sentences(&pages, &keywords("buffalo water"), 1, 1);
        assert_eq!(got[0].text, "The buffalo lies in water.");
        // Coverage ties at one word each: "fish" is in two sentences, "buffalo" in one, so buffalo comes first.
        let pages = ["Fish live in the lake. Fish eat small plants. The buffalo lies in the mud."];
        let got = best_sentences(&pages, &keywords("fish buffalo"), 3, 1);
        assert_eq!(got[0].text, "The buffalo lies in the mud.");
    }

    #[test]
    fn common_helper_words_are_not_keywords() {
        assert_eq!(keywords("වැස්ස ඇති වන්නේ කොහොමද?"), vec!["වැස්ස"]);
    }

    #[test]
    fn two_word_questions_need_both_words_and_each_page_gives_one_sentence() {
        let pages = ["It is hot today. The sun is hot at noon. The sun rises in the east.", "A hotel by the sun deck."];
        let words = keywords("Why is the sun hot?");
        let got = best_sentences(&pages, &words, 5, needed(&words));
        assert_eq!(got, vec![Pick { page: 0, text: "The sun is hot at noon.".into() }]);
        assert_eq!(needed(&keywords("rain")), 1);
    }

    #[test]
    fn sinhala_stems_drop_case_endings_so_other_forms_match() {
        assert_eq!(stem("අලියා"), "අලි");
        assert_eq!(stem("ශාකවලට"), "ශාක");
        assert_eq!(stem("ගස"), "ගස"); // too short to cut
        let pages = ["අලින් කැලයේ ජීවත් වෙති.", "ශාක වලට ජලය අවශ්‍ය වේ."];
        assert_eq!(best_sentences(&pages, &keywords("අලියා"), 3, 1).len(), 1);
        assert_eq!(best_sentences(&pages, &keywords("ශාකවලට"), 3, 1).len(), 1);
    }

    #[test]
    fn song_lines_are_not_answers() {
        assert!(sentences("we need you Water // we like you Water // without you.").is_empty());
    }

    #[test]
    fn best_sentences_need_a_keyword_and_skip_repeats() {
        let pages = ["Rain falls from clouds.", "Rain falls from clouds."];
        assert_eq!(best_sentences(&pages, &keywords("rain"), 3, 1).len(), 1);
        assert!(best_sentences(&pages, &keywords("tigers"), 3, 1).is_empty());
    }
}

/// The textbook tutor: a short AI explanation written only from the textbook sentences that page search found.
/// The model must answer NOT_IN_BOOKS when the sources do not cover the question; we then show no AI text.
pub const NOT_IN_BOOKS: &str = "NOT_IN_BOOKS";

/// Sources are (book title, page, text). Grade decides the reading level; lang is si, ta or en.
pub fn tutor_prompt(question: &str, grade: i64, lang: &str, sources: &[(String, i64, String)]) -> String {
    let language = match lang { "si" => "Sinhala", "ta" => "Tamil", _ => "English" };
    let level = if grade <= 5 { "3 to 5 very short, simple sentences a young child understands" } else { "a clear answer of at most 8 sentences" };
    let src: String = sources
        .iter()
        .enumerate()
        .map(|(i, (t, n, x))| format!("[{}] {t}, page {n}: {}\n", i + 1, x.chars().take(700).collect::<String>()))
        .collect();
    format!(
        "You are a kind teacher in a Sri Lankan school helping a Grade {grade} student.\n\
         Answer the question in {language}, in {level}.\n\
         Use ONLY the facts in the sources below. Do not add facts from elsewhere. After each fact, write the source \
         number in brackets, like [1].\n\
         If the sources do not answer the question, reply with exactly {NOT_IN_BOOKS} and nothing else.\n\
         No markdown, no lists, no emojis.\n\nSources:\n{src}\nQuestion: {question}"
    )
}

/// The model's reply, or None when it found no answer in the books (or replied with nothing usable).
pub fn tutor_answer(raw: &str) -> Option<String> {
    let a = raw.trim().trim_matches('"').trim();
    if a.is_empty() || a.contains(NOT_IN_BOOKS) {
        return None;
    }
    Some(a.chars().take(1500).collect())
}

#[cfg(test)]
mod tutor_tests {
    use super::*;

    #[test]
    fn prompt_carries_sources_level_language_and_the_refusal_word() {
        let p = tutor_prompt("why?", 4, "si", &[("Science 4".into(), 12, "Plants need sunlight.".into())]);
        assert!(p.contains("[1] Science 4, page 12: Plants need sunlight."));
        assert!(p.contains("Sinhala") && p.contains("very short") && p.contains(NOT_IN_BOOKS));
        assert!(tutor_prompt("x", 11, "ta", &[]).contains("Tamil"));
    }

    #[test]
    fn refusals_and_empty_replies_give_no_answer() {
        assert_eq!(tutor_answer("  NOT_IN_BOOKS "), None);
        assert_eq!(tutor_answer(""), None);
        assert_eq!(tutor_answer("\"Plants make food [1].\""), Some("Plants make food [1].".into()));
        assert_eq!(tutor_answer(&"a".repeat(2000)).map(|s| s.len()), Some(1500));
    }
}
