#!/bin/bash
# Drafts the Sinhala and Tamil blog articles from the English ones with `gem` (Mac only: agy/Kiro sign-in).
# The model writes each article for its readers using the facts of the English one and docs/glossary-si-ta.md;
# it does not translate line by line. Skips files that already exist. A native speaker reads them before they
# count as final. Usage: bash site/tools/blog-write.sh [slug...]
cd "$(dirname "$0")/.."
GLOSS=../docs/glossary-si-ta.md
one() {
  local slug=$1 lang=$2 name rules out=src/content/blog/$2/$1.md
  [ -s "$out" ] && return
  if [ "$lang" = si ]; then name="Sinhala (Sri Lanka)"; rules="Write natural, warm Sinhala as used by Sri Lankan parents and primary teachers today. Use the Sinhala terms from the glossary (ශ්‍රේණිය, වාරය, විෂය නිර්දේශය, පෙළපොත, ගුරු මාර්ගෝපදේශය, පසුගිය ප්‍රශ්න පත්‍ර, ශිෂ්‍යත්ව විභාගය). Use correct zero-width joiners (ශ්‍රී, ප්‍රශ්න)."
  else name="Tamil (Sri Lankan Tamil)"; rules="Write natural Sri Lankan Tamil as used by Tamil-medium parents and teachers in Sri Lanka. Use Sri Lankan terms from the glossary (பாடசாலை not பள்ளி, தவணை not பருவம், பரீட்சை not தேர்வு, புலமைப்பரிசில், அதிபர், வரவு இடாப்பு, மொழிமூலம்)."; fi
  local prompt="You write the $name version of a blog article for Smart School (eschool.edu.lk), a Sri Lankan school learning platform.
Rules:
- Write it for $name readers, not as a word-by-word translation. Keep every fact, number and feature exactly as in the English article; add nothing new, invent no features, numbers or quotes.
- $rules
- Keep the Markdown structure: the same front matter keys; translate only the values of title and description; keep date, photo, feature and tags exactly as they are. Keep ## headings and lists (headings in $name).
- Keep product name 'Smart School', email addresses, URLs, '/app/' and numbers as they are.
- Never use em dashes. Short, clear sentences.
- Output ONLY the finished Markdown file, starting with the --- line. No comments, no code fences.
Glossary and the English article follow."
  local tmp; tmp=$(mktemp)
  { cat "$GLOSS"; echo; echo "===== ENGLISH ARTICLE ====="; cat "src/content/blog/en/$slug.md"; } | timeout 600 gem "$prompt" > "$tmp" 2>/dev/null
  # Keep only from the first front matter line; refuse output without front matter.
  sed -n '/^---$/,$p' "$tmp" | sed '/^```/d' > "$tmp.md"
  if head -1 "$tmp.md" | grep -q '^---$' && grep -q '^title:' "$tmp.md" && grep -q '^photo:' "$tmp.md"; then mv "$tmp.md" "$out"; echo "ok $lang $slug"; else echo "FAIL $lang $slug"; fi
  rm -f "$tmp" "$tmp.md"
}
slugs=("$@"); [ ${#slugs[@]} -eq 0 ] && slugs=($(ls src/content/blog/en | sed 's/\.md$//'))
for s in "${slugs[@]}"; do
  one "$s" si & one "$s" ta & wait
done
echo blog-write-done
