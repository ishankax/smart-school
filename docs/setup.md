# Set up your own Smart School

This gets a working copy running on your computer with a small sample curriculum, then online on your own
Cloudflare account. The first part needs no Cloudflare account.

## 1. What you need

- Linux or macOS (tested on Ubuntu 26.04)
- [Node.js](https://nodejs.org) 22 or newer
- [Rust](https://rustup.rs), then:

```bash
rustup target add wasm32-unknown-unknown
cargo install worker-build --version 0.9.0
```

## 2. Run it on your computer

```bash
git clone https://github.com/ishankax/smart-school
cd smart-school
npm install
npm run build
npm run migrate:local
npm run sample:local
npm run dev
```

Open <http://localhost:8798/app/>. The first build takes several minutes. Everything you enter stays in the
`.wrangler/` folder; delete that folder to start again.

## 3. Make yourself the administrator

1. In the app, create an account as a teacher, with an email address. Choose EN at the top for English.
2. In a second terminal, give that account administrator rights, with your own address:

```bash
npx wrangler d1 execute smart-school -c wrangler.self-host.toml --local --command "UPDATE users SET is_platform_admin = 1 WHERE email = 'you@example.org'"
```

3. Reload the page. **Admin** appears in the menu.

Open **Lessons**, choose Grade 3 and EN to see the sample.

## 4. Add a school

1. Open **Admin > Schools and classes** and choose **Register a school**.
2. Teachers create their own accounts. Under **Admin > Users**, choose **Edit** next to a person to give them a role
   in the school. Give at least one person the School admin role.

For many schools at once, choose **Import schools** there and pick an Excel (.xlsx) or CSV file. The page has an empty
file to fill in, and shows what will be added before it saves anything. **Undo** in the same window removes the
schools of an import again, except those already in use.
**Export schools** saves the whole list as an Excel file that can be imported again.

Teachers can also ask to join with the school's number from the list; approve them there under **People**. **Edit**
renames a school, or removes it when it has no people, classes or documents.

## 5. Your own curriculum

`sample/curriculum.sql` is a complete example: copy it, change the text and ids, and load it the same way.

| Table | One row is | Notes |
| --- | --- | --- |
| `syllabi` | a subject in one grade and language | `grade` 1 to 13; `lang` `si`, `en` or `ta`; `framework` is any name for your syllabus edition |
| `units` | a unit of that subject | `term` and `ord` set the order |
| `unit_lessons` | a lesson text for a unit | `kind` is `intro`, `full`, `practical`, `activity` or `lab` |
| `documents` | a book, paper or worksheet | every question belongs to one; `status` `hidden` keeps it out of the library |
| `questions` | a practice question | for `mcq`, `answer` is the position of the right option, counting from 0 |

- Subject names come from `public/i18n/*.json` (`subject.mathematics` and so on). Add a line there for a new subject.
- In lesson text, a blank line starts a new paragraph and a line starting with `# ` is a heading.
- An `activity` is JSON: `{"tasks": [...]}`. The task types and their rules are in `public/activities/logic.js`.
- Pupils see `intro` and `full` lessons only when `review` is `approved`.
- After that, teachers can edit lesson text in the app itself, on the lesson page.
- `node --test test/*.js` checks the sample file. Only load books and papers you have permission to publish.

A new language or more than 13 grades needs code changes: both are fixed in the database rules and the API.

## 6. Put it online

You need a [Cloudflare](https://dash.cloudflare.com/sign-up) account with R2 turned on. Check Cloudflare's current
prices first. These steps follow Cloudflare's documentation; unlike the steps above, they have not been run
from start to finish with this template.

```bash
npx wrangler login
npx wrangler d1 create smart-school
npx wrangler r2 bucket create smart-school-files
npx wrangler r2 bucket create smart-school-public
```

In `wrangler.self-host.toml`, set `database_id` to the id printed by the second command, and `PUBLIC_FILES_URL` to
the public address you give the `smart-school-public` bucket. Then:

```bash
npx wrangler d1 migrations apply smart-school -c wrangler.self-host.toml --remote
npx wrangler d1 execute smart-school -c wrangler.self-host.toml --remote --file sample/curriculum.sql
npx wrangler deploy -c wrangler.self-host.toml
```

Create your account on the new address straight away, then repeat step 3 with `--remote` instead of `--local`, and step 4.

### Before real pupils use it

- **Names and links:** the code still names eschool.edu.lk in places: `api/core/src/notify.json` (emails),
  `api/worker/src/public_site.rs`, `public/api.js`, `public/ui.js`, `public/watch.js` and `public/views/lesson.js`.
  Photos also load from there. Search for `eschool.edu.lk` and use your own.
- **Password reset:** emails are off in this template, so people cannot reset a password themselves. To turn them on,
  copy the `[[send_email]]` block, the `MAIL_` values and `[triggers]` from `wrangler.toml` and use your own domain.
- **AI help:** the "ask" helper is off. To turn it on, copy the `[ai]` block from `wrangler.toml`. It is billed by use.
- **Children's data:** you are responsible for it. Follow your country's rules and keep backups
  (`npx wrangler d1 export`).

The public website in `site/` is written for eschool.edu.lk and is not needed to run the app.
