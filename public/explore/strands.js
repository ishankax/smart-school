// Knowledge tree branches. A unit joins the first branch whose rule matches its English title, so the same
// topic (say Addition) lines up from Grade 1 to Grade 5. Order matters: specific rules come first.
// shortcut: keyword rules on English titles; a unit without title_en or with new wording falls off the tree
// (shown under "Other" by the view). Upgrade to a stored strand per unit if reviewers want control.

const S = (key, re, en, si, ta) => ({ key, re, en, si, ta });

export const STRANDS = {
  mathematics: [
    S('pre', /pre-number|selecting|sorting|relationship/, 'Before numbers', 'පූර්ව සංඛ්‍යා සංකල්ප', 'எண்ணுக்கு முந்திய எண்ணக்கருக்கள்'),
    S('add', /add/, 'Addition', 'එකතු කිරීම', 'கூட்டல்'),
    S('sub', /subtract/, 'Subtraction', 'අඩු කිරීම', 'கழித்தல்'),
    S('mul', /multipl/, 'Multiplication', 'ගුණ කිරීම', 'பெருக்கல்'),
    S('div', /divis/, 'Division', 'බෙදීම', 'வகுத்தல்'),
    S('frac', /fraction|decimal/, 'Fractions and decimals', 'භාග සහ දශම', 'பின்னங்களும் தசமங்களும்'),
    S('money', /coin|money|transaction/, 'Money', 'මුදල්', 'பணம்'),
    S('time', /time|days of the week|calendar|clock/, 'Time', 'කාලය', 'நேரம்'),
    S('length', /length|height|distance/, 'Length', 'දිග', 'நீளம்'),
    S('mass', /mass|weight/, 'Mass', 'ස්කන්ධය', 'திணிவு'),
    S('capacity', /capacity|volume|liquid/, 'Capacity', 'ධාරිතාව', 'கனவளவு'),
    S('shapes', /shape|solid|geometric|symmetry|design|angle|scale drawing/, 'Shapes', 'හැඩතල', 'வடிவங்கள்'),
    S('patterns', /pattern/, 'Patterns', 'රටා', 'கோலங்கள்'),
    S('data', /graph|data|table/, 'Graphs', 'ප්‍රස්තාර', 'வரைபுகள்'),
    S('directions', /direction/, 'Directions', 'දිශා', 'திசைகள்'),
    S('number', /number|numeral|count|place value|zero/, 'Numbers', 'සංඛ්‍යා', 'எண்கள்'),
  ],
  environment: [
    S('animals', /animal/, 'Animals', 'සතුන්', 'விலங்குகள்'),
    S('plants', /plant|tree|crop|garden/, 'Plants', 'ශාක', 'தாவரங்கள்'),
    S('water', /water/, 'Water', 'ජලය', 'நீர்'),
    S('sky', /sky|earth|light|energy/, 'Earth, sky and energy', 'පෘථිවිය, අහස සහ ශක්තිය', 'பூமி, வானம், சக்தி'),
    S('food', /food|eat|drink/, 'Food', 'ආහාර', 'உணவு'),
    S('heritage', /heritage|custom|new year|sri lankans|past/, 'Heritage and customs', 'උරුමය සහ චාරිත්‍ර', 'மரபும் வழக்கங்களும்'),
    S('info', /information/, 'Information', 'තොරතුරු', 'தகவல்'),
    S('school', /school/, 'School', 'පාසල', 'பாடசாலை'),
    S('travel', /travel|transport|place/, 'Travel and places', 'ගමන් සහ ස්ථාන', 'பயணமும் இடங்களும்'),
    S('things', /things we use|work easier|change|resource|what we need/, 'Things we use', 'අප භාවිත කරන දේ', 'நாம் பயன்படுத்துபவை'),
    S('people', /well-being|home|behaviour|help|safety/, 'Me and other people', 'මම සහ අන් අය', 'நானும் மற்றவர்களும்'),
  ],
};

/** The branch key for a unit, or null (revision lessons, unknown wording, subjects without branches). */
export function strandOf(subject, titleEn) {
  const t = String(titleEn || '').toLowerCase();
  if (!t || /revision/.test(t)) return null;
  return STRANDS[subject]?.find((s) => s.re.test(t))?.key ?? null;
}
