-- Sample curriculum: Grade 3 Maths, English medium. Written for this repository, safe to copy and change.
-- Format: docs/setup.md, "Your own curriculum". Safe to load twice.
INSERT OR IGNORE INTO documents (id, kind, grade, subject, lang, title, status, created_at) VALUES ('sample-g3-maths-sheet', 'model_paper', 3, 'mathematics', 'en', 'Sample worksheet', 'hidden', unixepoch());
INSERT OR IGNORE INTO syllabi (id, grade, subject, lang, framework, status) VALUES ('sample-g3-maths', 3, 'mathematics', 'en', 'sample', 'current');

-- Unit 1: Counting in tens and ones
INSERT OR IGNORE INTO units (id, syllabus_id, term, ord, title, title_en, periods, review) VALUES ('sample-g3-maths-u1', 'sample-g3-maths', 1, 1, 'Counting in tens and ones', 'Counting in tens and ones', 6, 'approved');
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u1', 'intro', 'en', 'You can count big groups quickly by making bundles of ten. In this lesson you will bundle sticks and read the number they make.', 'approved', unixepoch());
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u1', 'full', 'en', '# Bundles of ten

Take 23 sticks. Tie ten sticks into a bundle. Tie another ten. You have 2 bundles and 3 sticks left.

# Tens and ones

2 bundles of ten make 20. The 3 loose sticks make 3 ones. 20 and 3 make 23.

# Try another

4 bundles and 7 sticks make 40 and 7. That is 47.', 'approved', unixepoch());
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u1', 'activity', 'en', '{"tasks": [{"t": "choose", "q": "Which number is 3 tens and 5 ones?", "opts": ["53", "35", "8"], "a": 1}, {"t": "num", "q": "How many tens are in 60?", "a": 6}, {"t": "tf", "q": "42 has 4 tens and 2 ones.", "a": true}]}', 'approved', unixepoch());
INSERT OR IGNORE INTO questions (doc_id, n, grade, subject, lang, unit_id, kind, stem, options, answer, answer_from, explanation, review) VALUES ('sample-g3-maths-sheet', '1', 3, 'mathematics', 'en', 'sample-g3-maths-u1', 'mcq', 'What number is 6 tens and 4 ones?', '["46", "64", "10", "604"]', '1', 'paper', '6 tens are 60. 60 and 4 make 64.', 'approved');
INSERT OR IGNORE INTO questions (doc_id, n, grade, subject, lang, unit_id, kind, stem, options, answer, answer_from, explanation, review) VALUES ('sample-g3-maths-sheet', '2', 3, 'mathematics', 'en', 'sample-g3-maths-u1', 'short', 'How many ones are left over when you bundle 58 sticks into tens?', '[]', '8', 'paper', '58 is 5 bundles of ten and 8 ones.', 'approved');

-- Unit 2: Adding two-digit numbers
INSERT OR IGNORE INTO units (id, syllabus_id, term, ord, title, title_en, periods, review) VALUES ('sample-g3-maths-u2', 'sample-g3-maths', 1, 2, 'Adding two-digit numbers', 'Adding two-digit numbers', 8, 'approved');
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u2', 'intro', 'en', 'You already add small numbers. In this lesson you will add bigger ones by adding the ones first and then the tens.', 'approved', unixepoch());
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u2', 'full', 'en', '# Add the ones

Let us add 24 and 13. First add the ones: 4 and 3 make 7.

# Add the tens

Now add the tens: 20 and 10 make 30.

# Put them together

30 and 7 make 37. So 24 + 13 = 37.', 'approved', unixepoch());
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u2', 'activity', 'en', '{"tasks": [{"t": "order", "q": "Put the steps for 31 + 25 in order.", "steps": ["Add the ones: 1 + 5 = 6", "Add the tens: 30 + 20 = 50", "Put them together: 56"]}, {"t": "num", "q": "42 + 16 = ?", "a": 58}, {"t": "fill", "q": "Choose the missing number.", "text": "20 + ___ = 27", "opts": ["5", "7", "9"], "a": 1}]}', 'approved', unixepoch());
INSERT OR IGNORE INTO questions (doc_id, n, grade, subject, lang, unit_id, kind, stem, options, answer, answer_from, explanation, review) VALUES ('sample-g3-maths-sheet', '3', 3, 'mathematics', 'en', 'sample-g3-maths-u2', 'mcq', '35 + 22 = ?', '["57", "55", "67", "13"]', '0', 'paper', '5 + 2 = 7 and 30 + 20 = 50, so the answer is 57.', 'approved');
INSERT OR IGNORE INTO questions (doc_id, n, grade, subject, lang, unit_id, kind, stem, options, answer, answer_from, explanation, review) VALUES ('sample-g3-maths-sheet', '4', 3, 'mathematics', 'en', 'sample-g3-maths-u2', 'short', '14 + 25 = ?', '[]', '39', 'paper', '4 + 5 = 9 and 10 + 20 = 30, so the answer is 39.', 'approved');

-- Unit 3: Flat shapes around us
INSERT OR IGNORE INTO units (id, syllabus_id, term, ord, title, title_en, periods, review) VALUES ('sample-g3-maths-u3', 'sample-g3-maths', 2, 3, 'Flat shapes around us', 'Flat shapes around us', 5, 'approved');
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u3', 'intro', 'en', 'Look around you. Doors, plates and windows all have shapes. In this lesson you will count their sides and corners.', 'approved', unixepoch());
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u3', 'full', 'en', '# Sides and corners

A triangle has 3 sides and 3 corners. A rectangle has 4 sides and 4 corners.

# Squares

A square also has 4 sides, and all of them are the same length.

# Circles

A circle is round. It has no corners.', 'approved', unixepoch());
INSERT OR IGNORE INTO unit_lessons (unit_id, kind, lang, body, review, updated_at) VALUES ('sample-g3-maths-u3', 'activity', 'en', '{"tasks": [{"t": "match", "q": "Match each shape to its number of corners.", "pairs": [["Triangle", "3 corners"], ["Square", "4 corners"], ["Circle", "No corners"]]}, {"t": "sort", "q": "Does it have corners?", "groups": ["Corners", "No corners"], "items": [["Triangle", 0], ["Circle", 1], ["Rectangle", 0], ["Square", 0]]}]}', 'approved', unixepoch());
INSERT OR IGNORE INTO questions (doc_id, n, grade, subject, lang, unit_id, kind, stem, options, answer, answer_from, explanation, review) VALUES ('sample-g3-maths-sheet', '5', 3, 'mathematics', 'en', 'sample-g3-maths-u3', 'mcq', 'Which shape has three sides?', '["Square", "Circle", "Triangle", "Rectangle"]', '2', 'paper', 'Tri means three: a triangle has three sides.', 'approved');
INSERT OR IGNORE INTO questions (doc_id, n, grade, subject, lang, unit_id, kind, stem, options, answer, answer_from, explanation, review) VALUES ('sample-g3-maths-sheet', '6', 3, 'mathematics', 'en', 'sample-g3-maths-u3', 'short', 'How many corners does a rectangle have?', '[]', '4', 'paper', 'A rectangle has 4 sides and 4 corners.', 'approved');
