# Smart School

A free and open-source school learning system, built in Sri Lanka by [Eudora Technology](https://eudora.lk).
Live at **[eschool.edu.lk](https://eschool.edu.lk)** for Grades 1 to 5, in Sinhala, Tamil and English.
The library and past papers also cover Grades 6 to 13.

## What it does

- Lessons and videos for each unit, following the term-by-term syllabus map
- Library and page-by-page textbook reader
- Learning games, practice questions, mock exams and past papers
- Practicals and hands-on labs
- Smart board mode with a phone as the remote
- Teacher tools: attendance, record book, assessment, term reports, messages
- Parent view: progress, weekly reports, messages to teachers
- School and tuition class spaces with classes, teachers and roles
- Picture PINs for children, no ads, family-only visibility

## For schools and governments

All schools, government and private, use the hosted service free. The code is MIT licensed, so an
education authority or school can also run its own copy and load its own curriculum.
My goal is a system a national school network can adopt. To talk about that, use
[eschool.edu.lk](https://eschool.edu.lk).

## Code

| Path | What |
| --- | --- |
| `api/` | Rust API on Cloudflare Workers (D1, R2) |
| `public/` | Web app in plain JavaScript |
| `site/` | Public website (Astro) |
| `mobile/` | Android app (Kotlin), not yet released |
| `migrations/` | Database schema |

## Run your own copy

Follow [docs/setup.md](docs/setup.md). It runs on your computer without a Cloudflare account and includes a
sample Grade 3 Maths curriculum in [sample/curriculum.sql](sample/curriculum.sql).

## Tests

```bash
node --test test/*.js
cd api && cargo test --workspace --exclude lms-worker
```

## What is not included

This is a snapshot of the source. Lesson content, textbooks, past papers, deployment scripts and account
settings are not part of this repository. A small sample curriculum is.

Contributions are welcome: open an issue first. Translations and accessibility fixes are good places to start.
