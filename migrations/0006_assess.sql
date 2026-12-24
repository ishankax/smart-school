-- Essential Learning Competencies, the child's level in each, term marks, report comments, student profile.
-- Stage 1 (Grades 1-2) list: NIE "Essential Learning Competencies Teachers' Guide Compendium" (draft 2017), pp. 26-28.
-- Stages 2 and 3 are added when an official list is in hand.
CREATE TABLE competencies (
  id TEXT PRIMARY KEY,
  stage INTEGER NOT NULL CHECK (stage BETWEEN 1 AND 3),
  num INTEGER NOT NULL,
  text_si TEXT NOT NULL,
  text_en TEXT,
  UNIQUE (stage, num)
);

-- One level per child per competency, kept across classes and years of the stage.
CREATE TABLE competency_levels (
  user_id INTEGER NOT NULL REFERENCES users(id),
  competency_id TEXT NOT NULL REFERENCES competencies(id),
  level TEXT NOT NULL CHECK (level IN ('far','near','proficient')),
  class_id INTEGER NOT NULL REFERENCES classes(id),
  marked_by INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (user_id, competency_id)
);

CREATE TABLE term_marks (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  term INTEGER NOT NULL CHECK (term BETWEEN 1 AND 3),
  subject TEXT NOT NULL,
  mark INTEGER NOT NULL CHECK (mark BETWEEN 0 AND 100),
  PRIMARY KEY (class_id, user_id, term, subject)
);

CREATE TABLE report_comments (
  class_id INTEGER NOT NULL REFERENCES classes(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  term INTEGER NOT NULL CHECK (term BETWEEN 1 AND 3),
  comment TEXT NOT NULL,
  PRIMARY KEY (class_id, user_id, term)
);

CREATE TABLE student_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  health_notes TEXT,
  notes TEXT,
  updated_by INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE measures (
  user_id INTEGER NOT NULL REFERENCES users(id),
  day TEXT NOT NULL,
  height_cm REAL,
  weight_kg REAL,
  recorded_by INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);

INSERT INTO competencies (id, stage, num, text_si, text_en) VALUES
  ('elc1-01', 1, 1, 'සියුම් ව නිරීක්ෂණය කර වෙනස්කම් ප්‍රකාශ කරයි.', 'Notices fine differences between pictures.'),
  ('elc1-02', 1, 2, 'තම අදහස් චිත්‍ර මගින් ප්‍රකාශ කරයි.', 'Expresses ideas through drawings.'),
  ('elc1-03', 1, 3, 'රූප රටා නිරීක්ෂණය කර ඊළඟට ආ යුතු රූපය හඳුනාගෙන ප්‍රකාශ කරයි.', 'Identifies the next picture in a pattern.'),
  ('elc1-04', 1, 4, 'දෙන ලද පින්තූර තර්‍කානුකූල අනුපිළිවෙළකට සකස් කර සිද්ධිය/ කතාව කියයි.', 'Arranges pictures in logical order and tells a story.'),
  ('elc1-05', 1, 5, 'ස්පර්‍ශයෙන් යමක් හඳුනාගෙන නම් කරයි.', 'Names objects by touch.'),
  ('elc1-06', 1, 6, 'එකම වර්‍ගයේ ද්‍රව්‍ය දිග අනුව පටිපාටිගත කරයි.', 'Orders objects of one kind by length.'),
  ('elc1-07', 1, 7, 'දුටු සිද්ධියක් පැහැදිලි ව විස්තර කරයි.', 'Describes an observed event clearly.'),
  ('elc1-08', 1, 8, 'තමා පිළිබඳ මුලික තොරතුරු නිවැරදිව ලියයි.', 'Writes basic personal details correctly.'),
  ('elc1-09', 1, 9, 'පෞද්ගලික පිරිසිදුකම හා පිළිවෙළ පිළිබඳ සැලකිලිමත්ව කටයුතු කරයි.', 'Keeps self clean and tidy.'),
  ('elc1-10', 1, 10, 'සෞඛ්‍යවත් ආහාර තෝරා ගැනිමේ පුරුදු ප්‍රදර්‍ශනය කරයි.', 'Shows healthy food choices.'),
  ('elc1-11', 1, 11, 'ප්‍රශ්න කරමින් තොරතුරු දැන ගනියි.', 'Asks questions to learn.'),
  ('elc1-12', 1, 12, 'ආහාර ගැනීමේ හොඳ පුරුදු ප්‍රදර්‍ශනය කරයි.', 'Shows good eating habits.'),
  ('elc1-13', 1, 13, 'තමා සිටින ස්ථානයේ පිරිසිදුකම හා පිළිවෙළ පිළිබඳ සැලකිලිමත්ව කටයුතු කරයි.', 'Keeps the immediate place clean and tidy.'),
  ('elc1-14', 1, 14, 'තාල තබමින් හෝ රංගනය කරමින් සාමූහික ව ගායනයට එක්වෙයි.', 'Joins group singing with rhythm or actions.'),
  ('elc1-15', 1, 15, '1 සිට 50 තෙක් ඕනෑම සංඛ්‍යාවක් කියවයි.', 'Reads any number from 1 to 50.'),
  ('elc1-16', 1, 16, 'සරල වචන අසා නිවැරදිව පැහැදිලි අකුරෙන් ලියයි.', 'Writes simple dictated words legibly.'),
  ('elc1-17', 1, 17, 'සරල වාචික උපදෙස් අනුව ක්‍රියා කරයි.', 'Follows simple oral instructions.'),
  ('elc1-18', 1, 18, 'සරල කවියක් මතකයෙන් ගායනා කරයි.', 'Sings a simple poem from memory.'),
  ('elc1-19', 1, 19, 'තමාගේ මෙන් ම අන් අයගේ ද ආරක්ෂාව පිළිබඳ සැලකිලිමත් ව කටයුතු කරයි.', 'Attends to safety of self and others.'),
  ('elc1-20', 1, 20, 'උපකරණ භාවිත කරමින් ඉන්ද්‍රිය සමායෝජනයෙන් යුතු ව සෙල්ලම්වල නිරත වෙයි.', 'Plays with tools and shows coordination.'),
  ('elc1-21', 1, 21, 'ද්‍රව්‍ය ගොඩක් ගණන් කර අගය ඉලක්කමෙන් පැහැදිලි ව ලියයි.', 'Counts a pile of objects and writes the number.'),
  ('elc1-22', 1, 22, 'ජ්‍යාමිතික හැඩ හඳුනා ගෙන නම් කරයි.', 'Identifies and names geometric shapes.'),
  ('elc1-23', 1, 23, 'ද්‍රව්‍ය හා උපකරණ සැලකිලිමත් ව පරිහරණය කරයි.', 'Uses materials and tools carefully.'),
  ('elc1-24', 1, 24, 'දෙන ලද දිගක් අභිමත ඒකකයකින් නිවැරදි ව මැන ආසන්න අගය ප්‍රකාශ කරයි.', 'Measures a length with a chosen unit.'),
  ('elc1-25', 1, 25, 'පාසල් පරිසරය තුළ ආචාරශීලීව කටයුතු කරයි.', 'Behaves politely in school.'),
  ('elc1-26', 1, 26, 'පරිසරය ගවේෂණය කර තොරතුරු අනාවරණය කරගෙන ප්‍රකාශ කරයි.', 'Explores the environment and reports findings.'),
  ('elc1-27', 1, 27, 'රූපික ප්‍රකාශන හඳුනා ගෙන ක්‍රියාවලියක් සම්පුර්‍ණ කරයි.', 'Recognises figures and completes a process.'),
  ('elc1-28', 1, 28, 'තනි ඉලක්කමේ සංඛ්‍යා දෙකක එකතුව ලියා දක්වයි.', 'Writes the sum of two single-digit numbers.'),
  ('elc1-29', 1, 29, 'නවයට (9) නොවැඩි සංඛ්‍යාවකින් ඊට අඩු සංඛ්‍යාවක් අඩුකර පිළිතුර ලියා දක්වයි.', 'Subtracts a number up to 9 from a smaller number.'),
  ('elc1-30', 1, 30, 'ඉදිරිපත් කරනු ලබන ජේදයක් නිවැරදි ව, නිසි උච්චාරණය සහිතව කියවයි.', 'Reads a passage correctly with proper pronunciation.'),
  ('elc1-31', 1, 31, 'ද්‍රව්‍ය කට්ටලයක් ඇසුරෙන් තිරස් හා සිරස් ගොඩනැගීම් කර එය විස්තර කරයි.', 'Builds horizontal and vertical structures from materials and describes them.'),
  ('elc1-32', 1, 32, 'කාර්‍යයක් ආරම්භ කර අවසානය දක්වා පවත්වාගෙන යයි.', 'Starts a task and sees it through.'),
  ('elc1-33', 1, 33, 'තමාගේ වාරය එළඹෙන තුරු ඉවසිලිමත්ව කටයුතු කරයි.', 'Waits patiently for a turn.'),
  ('elc1-34', 1, 34, 'හැඩය හා පිහිටීම වෙනස් වුවත් අඩංගු ප්‍රමාණය වෙනස් නොවන බව හඳුනා ගෙන ප්‍රකාශ කරයි.', 'Recognises that volume stays the same when shape changes.'),
  ('elc1-35', 1, 35, 'තෝරාගත් අවස්ථාවක් අභිරූපණය කරයි.', 'Acts out a chosen situation.'),
  ('elc1-36', 1, 36, 'සංඛ්‍යාවක අගය දහයේ ඒවායින් හා එකේ ඒවායින් වෙන් කර දක්වයි.', 'Shows tens and ones in a number.'),
  ('elc1-37', 1, 37, 'පින්තූරයක් බලා සරල වැකියක් ලියයි.', 'Writes a simple sentence about a picture.'),
  ('elc1-38', 1, 38, 'සරල වැකියක් කියවා අසනු ලබන ප්‍රශ්නවලට වාචිකව පිළිතුරු දෙයි.', 'Reads a simple sentence and answers questions orally.'),
  ('elc1-39', 1, 39, 'සරල මැහුම් ක්‍රමයක් භාවිත කර රෙදි කැබලි දෙකක් මූට්ටු කරයි.', 'Joins two cloth pieces with a simple stitch.'),
  ('elc1-40', 1, 40, 'තිරස්ව තබන ලද දණ්ඩක් මත සමබරව ඇවිදියි.', 'Walks balanced along a horizontal beam.'),
  ('elc1-41', 1, 41, 'අකුරු පැහැදිලිව හා නිවැරදිව සරල වැකියක් පිටපත් කරයි.', 'Copies a simple sentence clearly.'),
  ('elc1-42', 1, 42, 'ගණුදෙනු සඳහා භාවිතවන කාසි හඳුනාගෙන නම් කරයි.', 'Identifies and names coins used in transactions.'),
  ('elc1-43', 1, 43, 'ආගමික වතාවත්වල දී නිවැරදි චර්‍යා ප්‍රදර්‍ශනය කරයි.', 'Behaves correctly at religious observances.'),
  ('elc1-44', 1, 44, 'සරල ඉංග්‍රීසි යෙදුම් උපයෝගී කරගෙන කතා කරයි.', 'Uses simple English expressions in speech.'),
  ('elc1-45', 1, 45, 'දෙමළ බසින් අසන සරල ප්‍රශ්නවලට දෙමළ බසින් පිළිතුරු දෙයි.', 'Answers simple Tamil questions in Tamil.'),
  ('elc1-46', 1, 46, 'වස්තුවක බර, අභිමත ඒකකයකින් මැන ආසන්න අගය ප්‍රකාශ කරයි.', 'Estimates an object''s weight using a chosen unit.'),
  ('elc1-47', 1, 47, 'සිට ගැනීමේ දී හා අසුනක හිඳගැනීමේ දී නිවැරදි ඉරියව් ප්‍රදර්‍ශනය කරයි.', 'Shows correct posture when standing and sitting.'),
  ('elc1-48', 1, 48, 'ඇවිදීමේ නිවැරදි ඉරියව් ප්‍රදර්‍ශනය කරයි.', 'Shows correct walking posture.');
