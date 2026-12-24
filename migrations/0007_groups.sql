-- Phase 3c: auto groups, group tasks and starter practicals.
CREATE TABLE class_groups (
  id INTEGER PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  num INTEGER NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('random','mixed')),
  made_at INTEGER NOT NULL,
  UNIQUE (class_id, num)
);

CREATE TABLE group_members (
  group_id INTEGER NOT NULL REFERENCES class_groups(id),
  user_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX group_members_user ON group_members (user_id);

-- Starter practicals and assignments; org_id NULL means part of the built-in set.
CREATE TABLE practicals (
  id TEXT PRIMARY KEY,
  grade INTEGER NOT NULL,
  subject TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('practical','assignment')),
  unit_id TEXT,
  title_si TEXT NOT NULL,
  title_en TEXT NOT NULL,
  materials_si TEXT NOT NULL DEFAULT '',
  materials_en TEXT NOT NULL DEFAULT '',
  steps_si TEXT NOT NULL,
  steps_en TEXT NOT NULL
);
CREATE INDEX practicals_grade ON practicals (grade, subject);

CREATE TABLE group_tasks (
  id INTEGER PRIMARY KEY,
  class_id INTEGER NOT NULL REFERENCES classes(id),
  practical_id TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('practical','assignment')),
  title TEXT NOT NULL,
  materials TEXT NOT NULL DEFAULT '',
  steps TEXT NOT NULL DEFAULT '',
  due TEXT,
  created_by INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX group_tasks_class ON group_tasks (class_id);

CREATE TABLE task_status (
  task_id INTEGER NOT NULL REFERENCES group_tasks(id),
  group_id INTEGER NOT NULL REFERENCES class_groups(id),
  status TEXT NOT NULL CHECK (status IN ('done','partly','not')),
  marked_by INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (task_id, group_id)
);

INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g1-len', 1, 'mathematics', 'practical', 'g1-mathematics-si-2026-u14', 'දිගද? කොටද?', 'Longer or shorter?', 'විවිධ දිගින් යුත් කෝටු, කොළ සහ පැන්සල්', 'Sticks, leaves and pencils of different lengths', 'සෑම කණ්ඩායමක්ම කෝටු හෝ කොළ 5ක් එකතු කරන්න.
කෙළවර එක පෙළට තබා දෙකක් පැත්තෙන් පැත්තට තබන්න. දිග කුමක්ද?
කොටම එකේ සිට දිගම එක දක්වා පෙළට තබන්න.
ඔබේ පෙළ පන්තියට පෙන්වන්න.', 'Each group collects 5 sticks or leaves.
Hold two side by side with the ends together. Which is longer?
Line them up from shortest to longest.
Show the line to the class.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g1-wt', 1, 'mathematics', 'practical', 'g1-mathematics-si-2026-u15', 'බරද? සැහැල්ලුද?', 'Heavier or lighter?', 'ගලක්, කොළයක්, පොතක්, බෝතල් මූඩියක්', 'A stone, a leaf, a book, a bottle cap', 'එක් එක් අතේ එක් දෙයක් තබා ගන්න.
බර වැඩි කුමක්දැයි කියන්න.
කණ්ඩායමේ සෑම දරුවෙක්ම උත්සාහ කර එකඟ වන්න.
සැහැල්ලුම එකේ සිට බරම එක දක්වා පෙළට තබන්න.', 'Hold one thing in each hand.
Say which one is heavier.
Let each child in the group try and agree.
Put the things in order from lightest to heaviest.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g1-cap', 1, 'mathematics', 'practical', 'g1-mathematics-si-2026-u16', 'වැඩිපුර අල්ලන්නේ කුමක්ද?', 'Which holds more?', 'හැඩය වෙනස් බෝතල් දෙකක්, කුඩා කෝප්පයක්, වතුර හෝ වැලි', 'Two bottles of different shapes, a small cup, water or sand', 'වැඩිපුර අල්ලන්නේ කුමන බෝතලයදැයි අනුමාන කරන්න.
කෝප්පයෙන් එක් බෝතලයක් පුරවන්න. කෝප්ප ගණන ගණන් කරන්න.
අනෙක් බෝතලයටත් එසේම කරන්න.
වැඩි කෝප්ප ගණනක් අවශ්‍ය වූයේ කුමකටද? ඔබේ අනුමානය හරිද?', 'Guess which bottle holds more.
Fill one bottle using the cup. Count the cups.
Do the same for the other bottle.
Which needed more cups? Was your guess right?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g1-seed', 1, 'environment', 'practical', 'g1-environment-si-2026-u3', 'මුං ඇටයක් වවමු', 'Grow a green gram seed', 'මුං ඇට, කෝප්පයක්, තෙත් පුළුන් හෝ පස්, වතුර', 'Green gram seeds, a cup, wet cotton or soil, water', 'කෝප්පයට තෙත් පුළුන් හෝ පස් දමන්න.
ඒ මත ඇට 3ක් තබන්න.
දිනපතා වතුර ටිකක් දමන්න.
සතියක් පුරා දිනපතා ඇට ඇඳ බලන්න.', 'Put wet cotton or soil in the cup.
Place 3 seeds on it.
Add a little water every day.
Draw the seeds each day for one week.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g1-sort', 1, 'mathematics', 'practical', 'g1-mathematics-si-2026-u1', 'කූඩය වෙන් කරමු', 'Sort the basket', 'කොළ, ගල්, ඇට සහ මල් ඇති කූඩයක්', 'A basket of leaves, stones, seeds and flowers', 'කූඩය පැදුරක් මත හිස් කරන්න.
එකම පාටින් යුත් දේවල් එකට තබන්න.
දැන් ප්‍රමාණය අනුව නැවත වෙන් කරන්න.
ඔබ වෙන් කළ ආකාරය පන්තියට කියන්න.', 'Empty the basket on a mat.
Put things of the same colour together.
Now sort them again by size.
Tell the class how you sorted them.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g2-span', 2, 'mathematics', 'practical', 'g2-mathematics-si-2016-u11', 'වියතින් මනිමු', 'Measure with hand spans', 'ඔබේ අත්, මේසයක්, දොරක්, පොතක්', 'Your hands, a desk, a door, a book', 'ඔබේ වියතින් මේසය මනින්න. ගණන් කරන්න.
කණ්ඩායමේ සෑම දරුවෙක්ම එය මනින්න.
සෑම කෙනෙකුගේම සංඛ්‍යාව ලියන්න.
සංඛ්‍යා වෙනස් වන්නේ ඇයි?', 'Measure the desk with your hand spans. Count them.
Each child in the group measures it too.
Write everyone''s number.
Why are the numbers different?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g2-liq', 2, 'mathematics', 'practical', 'g2-mathematics-si-2016-u16', 'දියර සසඳමු', 'Compare liquids', 'එකම ප්‍රමාණයේ බෝතල් තුනක්, වතුර, සලකුණු පෑනක්', 'Three bottles of the same size, water, a marker', 'එක් එක් බෝතලයට වතුර ටිකක් දමන්න.
එක් එක් බෝතලයේ වතුර මට්ටම සලකුණු කරන්න.
වැඩිම ප්‍රමාණය කුමකද? අඩුම ප්‍රමාණය කුමකද?
බෝතල් පිළිවෙළට තබන්න.', 'Pour some water into each bottle.
Mark the water level on each bottle.
Which has the most? Which has the least?
Put the bottles in order.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g2-bal', 2, 'mathematics', 'practical', 'g2-mathematics-si-2016-u22', 'හැංගර් තරාදියක් හදමු', 'Make a hanger balance', 'ඇඳුම් හැංගරයක්, නූල්, කුඩා බෑග් දෙකක්, කිරන්න දේවල්', 'A clothes hanger, string, two small bags, things to weigh', 'හැංගරයේ දෙකෙළවරට බෑගයක් බැගින් බඳින්න.
හැංගරය ඇණයක හෝ කෝටුවක එල්ලන්න.
එක් එක් බෑගයට එක් දෙයක් දමන්න.
පහළට යන පැත්ත බර වැඩිය. යුගල 4ක් උත්සාහ කරන්න.', 'Tie a bag to each end of the hanger.
Hang the hanger from a nail or a stick.
Put one thing in each bag.
The side that goes down is heavier. Try 4 pairs.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g2-float', 2, 'environment', 'practical', 'g2-environment-si-2016-u4', 'පාවෙයිද? ගිලෙයිද?', 'Float or sink?', 'වතුර බේසමක්, කොළයක්, ගලක්, බෝතල් මූඩියක්, කෝටුවක්, කාසියක්', 'A basin of water, a leaf, a stone, a bottle cap, a twig, a coin', 'අනුමාන කරන්න: පාවෙයිද ගිලෙයිද?
එක් එක් දෙය වතුරට සෙමින් දමන්න.
ගොඩවල් දෙකක් හදන්න: පාවෙන සහ ගිලෙන.
හරි වූ අනුමාන මොනවාද?', 'Guess: will it float or sink?
Put each thing in the water gently.
Make two piles: float and sink.
Which guesses were right?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g2-hunt', 2, 'environment', 'practical', 'g2-environment-si-2016-u3', 'වත්තේ සතුන් සොයමු', 'Garden animal hunt', 'කඩදාසි, පැන්සලක්, පාසල් වත්ත', 'Paper, a pencil, the school garden', 'ගුරුවරයා සමඟ වත්ත වටා නිහඬව ඇවිදින්න.
සතෙකු දකින සෑම විටම එහි නම අසල ඉරක් අඳින්න.
ඉරි ගණන් කරන්න.
වැඩිපුරම දුටුවේ කුමන සතාද?', 'Walk quietly around the garden with your teacher.
Each time you see an animal, make a mark next to its name.
Count the marks.
Which animal did you see most?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g3-rope', 3, 'mathematics', 'practical', 'g3-mathematics-si-2018-u4', 'නූලෙන් පන්ති කාමරය මනිමු', 'Measure the classroom with string', 'දිගු නූලක්, මීටර කෝදුවක්, හුණු', 'A long string, a metre ruler, chalk', 'කෝදුව භාවිතයෙන් සෑම මීටරයකටම නූලේ ගැටයක් ගසන්න.
නූල එක් බිත්තියක් දිගේ අදින්න.
ගැට ගණන් කර දිග මීටර වලින් සොයන්න.
අනෙක් බිත්තියත් මනින්න. දිග කුමක්ද?', 'Tie a knot in the string at every metre, using the ruler.
Stretch the string along one wall.
Count the knots to find the length in metres.
Measure the other wall. Which is longer?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g3-clock', 3, 'mathematics', 'practical', 'g3-mathematics-si-2018-u6', 'කඩදාසි පිඟාන ඔරලෝසුව', 'Paper plate clock', 'කඩදාසි පිඟානක් හෝ කාඩ්බෝඩ් රවුමක්, කාඩ් තීරු දෙකක්, අල්පෙනෙත්තක්, පැන්සලක්', 'A paper plate or card circle, two card strips, a pin, a pencil', 'ඔරලෝසුවක මෙන් පිඟාන වටා 1 සිට 12 දක්වා ලියන්න.
කෙටි කටුවක් සහ දිගු කටුවක් කපන්න.
කටු දෙකම මැදට අල්පෙනෙත්තෙන් සවි කරන්න.
එක් දරුවෙක් වේලාවක් කියයි, කණ්ඩායම එය පෙන්වයි.', 'Write 1 to 12 around the plate like a clock.
Cut a short hand and a long hand.
Pin both hands to the centre.
One child says a time, the group shows it.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g3-shop', 3, 'mathematics', 'practical', 'g3-mathematics-si-2018-u14', 'පන්තියේ කඩය', 'Class shop', 'හිස් පැකට්, මිල කාඩ්, කඩදාසි මුදල්', 'Empty packets, price cards, paper money', 'සෑම පැකට්ටුවකටම මිල කාඩ්පතක් තබන්න.
එක් දරුවෙක් කඩේ මුදලාලි; අනෙක් අය මිලදී ගනිති.
ගෙවා ඉතිරි මුදල එකට ගණන් කරන්න.
මාරුවෙන් මාරුවට මුදලාලි වන්න.', 'Put a price card on each packet.
One child is the shopkeeper; the others buy.
Pay and count the change together.
Take turns being the shopkeeper.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g3-dry', 3, 'environment', 'practical', 'g3-environment-si-2018-u8', 'වතුර කොහේ යයිද?', 'Where does the water go?', 'එකම ප්‍රමාණයේ තෙත් රෙදි කෑලි දෙකක්', 'Two wet cloths of the same size', 'එක් රෙද්දක් අව්වේත් අනෙක සෙවණේත් එල්ලන්න.
සෑම විනාඩි 15කට වරක් ඒවා ස්පර්ශ කරන්න.
මුලින්ම වියළුණේ කුමක්ද?
සාකච්ඡා කරන්න: වතුර කොහේ ගියාද?', 'Hang one cloth in the sun and one in the shade.
Touch them every 15 minutes.
Which dried first?
Talk: where did the water go?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g3-leaf', 3, 'environment', 'assignment', 'g3-environment-si-2018-u3', 'අපේ කොළ පොත', 'Our leaf book', 'විවිධ ශාක 6ක කොළ, කඩදාසි, මැලියම්', 'Leaves from 6 different plants, paper, glue', 'සෑම දරුවෙක්ම නිවසින් වෙනස් කොළ 2ක් ගෙන එන්න.
දින 2ක් පරණ පොතක් ඇතුළේ තද කර තබන්න.
එක් පිටුවකට එක් කොළයක් අලවා ශාකයේ නම ලියන්න.
ඔබේ කණ්ඩායමේ පොත පන්තියට පෙන්වන්න.', 'Each child brings 2 different leaves from home.
Press them flat inside an old book for 2 days.
Paste one leaf on each page and write the plant''s name.
Show your group''s book to the class.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g4-coin', 4, 'mathematics', 'practical', 'g4-mathematics-si-2019-u14', 'කාසිවලින් කිරමු', 'Weigh with coins', 'හැංගර් තරාදියක්, එකම වර්ගයේ කාසි රාශියක්, මකනයක්, පැන්සලක්, යතුරක්', 'A hanger balance, many coins of the same kind, an eraser, a pencil, a key', 'මකනය එක් බෑගයකට දමන්න.
සමබර වන තුරු අනෙක් බෑගයට කාසි දමන්න.
කාසි කීයක් බරදැයි ලියන්න.
පැන්සල සහ යතුර සඳහාද එසේම කරන්න. පිළිවෙළට තබන්න.', 'Put the eraser in one bag.
Add coins to the other bag until it balances.
Write how many coins it weighed.
Do the same for the pencil and the key. Order them.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g4-cups', 4, 'mathematics', 'practical', 'g4-mathematics-si-2019-u13', 'ලීටරයක කෝප්ප කීයද?', 'How many cups in a litre?', 'ලීටර 1 බෝතලයක්, කෝප්පයක්, වතුර', 'A 1 litre bottle, a cup, water', 'බෝතලය පිරවීමට කෝප්ප කීයක් අවශ්‍යදැයි අනුමාන කරන්න.
කෝප්පයෙන් කෝප්පය බෝතලය පුරවා ගණන් කරන්න.
ලියන්න: ලීටර 1 = කෝප්ප ___.
වෙනත් කණ්ඩායමක් සමඟ සසඳන්න. ඔබේ කෝප්ප එකම ප්‍රමාණයද?', 'Guess how many cups fill the bottle.
Fill the bottle cup by cup and count.
Write: 1 litre = ___ cups.
Compare with another group. Were your cups the same size?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g4-dark', 4, 'environment', 'practical', 'g4-environment-si-2019-u3', 'ශාකයකට අවශ්‍ය කුමක්ද?', 'What does a plant need?', 'කෝප්පවල කුඩා පැළ දෙකක්, පෙට්ටියක්, වතුර', 'Two small seedlings in cups, a box, water', 'පැළ දෙකටම එක සමාන ලෙස වතුර දමන්න.
එකක් එළියේ ද අනෙක පෙට්ටිය යට ද තබන්න.
සතියක් පුරා දිනපතා දෙකම බලන්න.
ඒවා අඳින්න. වෙනස් වූයේ කුමක්ද? ඇයි?', 'Water both seedlings the same.
Put one in the light and one under the box.
Look at both every day for a week.
Draw them. What changed? Why?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g4-shape', 4, 'mathematics', 'practical', 'g4-mathematics-si-2019-u35', 'හැඩ සොයමු', 'Shape hunt', 'කඩදාසි, පැන්සලක්', 'Paper, a pencil', 'වගුවක් අඳින්න: සමචතුරස්‍රය, සෘජුකෝණාස්‍රය, වෘත්තය, ත්‍රිකෝණය.
පාසල වටා ඇවිද එක් එක් හැඩය සොයන්න.
ඔබ සොයාගත් දේ වගුවේ ලියන්න.
ඔබේ කණ්ඩායම වැඩිපුරම සොයාගත් හැඩය කුමක්ද?', 'Draw a table: square, rectangle, circle, triangle.
Walk around the school and find each shape.
Write what you found in the table.
Which shape did your group find most?');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g5-pace', 5, 'mathematics', 'practical', 'g5-mathematics-si-2020-2-u10', 'පියවරෙන් ක්‍රීඩා පිටිය මනිමු', 'Measure the playground with paces', 'මිනුම් පටියක් හෝ මීටර නූලක්, හුණු', 'A measuring tape or a metre string, chalk', 'සාමාන්‍ය පියවර 10ක් ඇවිද ආරම්භය සහ අවසානය සලකුණු කරන්න.
එම දුර මීටර වලින් මනින්න. එක් පියවරක දිග සොයන්න.
ක්‍රීඩා පිටිය දිගේ ඔබේ පියවර ගණන් කරන්න.
එහි දිග මීටර වලින් ගණනය කරන්න. පටියෙන් පරීක්ෂා කරන්න.', 'Walk 10 normal paces and mark the start and end.
Measure that distance in metres. Find one pace.
Count your paces along the playground.
Work out its length in metres. Check with the tape.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g5-filter', 5, 'environment', 'practical', 'g5-environment-si-2020-u8', 'බොර වතුර පිරිසිදු කරමු', 'Clean the muddy water', 'කපන ලද ප්ලාස්ටික් බෝතලයක්, රෙදි, වැලි, කුඩා ගල්, අඟුරු, බොර වතුර', 'A cut plastic bottle, cloth, sand, small stones, charcoal, muddy water', 'බෝතලයේ ඉහළ කොටස උඩු යටිකුරු කර බෙල්ලට රෙද්දක් දමන්න.
අඟුරු, ඉන්පසු වැලි, ඉන්පසු කුඩා ගල් දමන්න.
බොර වතුර සෙමින් වත් කරන්න.
පෙර සහ පසු වතුර සසඳන්න. එය බොන්න එපා.', 'Turn the top of the bottle upside down and put cloth in the neck.
Add charcoal, then sand, then small stones.
Pour the muddy water in slowly.
Compare the water before and after. Do not drink it.');
INSERT INTO practicals (id, grade, subject, kind, unit_id, title_si, title_en, materials_si, materials_en, steps_si, steps_en) VALUES ('p-g5-food', 5, 'environment', 'assignment', 'g5-environment-si-2020-u6', 'අපේ ආහාර පෝස්ටරය', 'Our meals poster', 'විශාල කඩදාසියක්, පාට පැන්සල්, පරණ පත්තරවල පින්තූර', 'A large paper, coloured pencils, pictures from old papers', 'සෑම දරුවෙක්ම ඊයේ කෑ දේ ලියන්න.
ආහාර කාණ්ඩ කරන්න: ශක්තිය, වර්ධනය, ආරක්ෂාව.
එක් දිනක් සඳහා සමබර ආහාර වේලක පෝස්ටරයක් සාදන්න.
ඔබේ පෝස්ටරය පන්තියට ඉදිරිපත් කරන්න.', 'Each child writes what they ate yesterday.
Sort the foods into groups: energy, growth, protection.
Make a poster with a balanced meal for one day.
Present your poster to the class.');
