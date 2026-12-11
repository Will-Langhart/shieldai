// Finds Bible references like "John 8:58", "1 Cor 15:3–8" or "Ps. 23:1" in
// prose and maps them to the USFM ids api.bible uses (JHN, 1CO, PSA), so chat
// answers can link straight into the reader at /bible?ref=JHN.8.58.

const BOOKS: Array<[id: string, names: string[]]> = [
  ['GEN', ['Genesis', 'Gen']], ['EXO', ['Exodus', 'Exod', 'Ex']], ['LEV', ['Leviticus', 'Lev']],
  ['NUM', ['Numbers', 'Num']], ['DEU', ['Deuteronomy', 'Deut', 'Dt']], ['JOS', ['Joshua', 'Josh']],
  ['JDG', ['Judges', 'Judg']], ['RUT', ['Ruth']], ['1SA', ['1 Samuel', '1 Sam']], ['2SA', ['2 Samuel', '2 Sam']],
  ['1KI', ['1 Kings', '1 Kgs']], ['2KI', ['2 Kings', '2 Kgs']], ['1CH', ['1 Chronicles', '1 Chron', '1 Chr']],
  ['2CH', ['2 Chronicles', '2 Chron', '2 Chr']], ['EZR', ['Ezra']], ['NEH', ['Nehemiah', 'Neh']],
  ['EST', ['Esther', 'Esth']], ['JOB', ['Job']], ['PSA', ['Psalms', 'Psalm', 'Pss', 'Ps']],
  ['PRO', ['Proverbs', 'Prov']], ['ECC', ['Ecclesiastes', 'Eccl', 'Eccles']],
  ['SNG', ['Song of Solomon', 'Song of Songs', 'Song']], ['ISA', ['Isaiah', 'Isa']], ['JER', ['Jeremiah', 'Jer']],
  ['LAM', ['Lamentations', 'Lam']], ['EZK', ['Ezekiel', 'Ezek']], ['DAN', ['Daniel', 'Dan']],
  ['HOS', ['Hosea', 'Hos']], ['JOL', ['Joel']], ['AMO', ['Amos']], ['OBA', ['Obadiah', 'Obad']],
  ['JON', ['Jonah']], ['MIC', ['Micah', 'Mic']], ['NAM', ['Nahum', 'Nah']], ['HAB', ['Habakkuk', 'Hab']],
  ['ZEP', ['Zephaniah', 'Zeph']], ['HAG', ['Haggai', 'Hag']], ['ZEC', ['Zechariah', 'Zech']],
  ['MAL', ['Malachi', 'Mal']], ['MAT', ['Matthew', 'Matt', 'Mt']], ['MRK', ['Mark', 'Mk']],
  ['LUK', ['Luke', 'Lk']], ['JHN', ['John', 'Jn']], ['ACT', ['Acts']], ['ROM', ['Romans', 'Rom']],
  ['1CO', ['1 Corinthians', '1 Cor']], ['2CO', ['2 Corinthians', '2 Cor']], ['GAL', ['Galatians', 'Gal']],
  ['EPH', ['Ephesians', 'Eph']], ['PHP', ['Philippians', 'Phil']], ['COL', ['Colossians', 'Col']],
  ['1TH', ['1 Thessalonians', '1 Thess']], ['2TH', ['2 Thessalonians', '2 Thess']],
  ['1TI', ['1 Timothy', '1 Tim']], ['2TI', ['2 Timothy', '2 Tim']], ['TIT', ['Titus']],
  ['PHM', ['Philemon', 'Phlm']], ['HEB', ['Hebrews', 'Heb']], ['JAS', ['James', 'Jas']],
  ['1PE', ['1 Peter', '1 Pet']], ['2PE', ['2 Peter', '2 Pet']], ['1JN', ['1 John', '1 Jn']],
  ['2JN', ['2 John', '2 Jn']], ['3JN', ['3 John', '3 Jn']], ['JUD', ['Jude']],
  ['REV', ['Revelation', 'Rev']],
]

const ID_BY_NAME = new Map<string, string>()
for (const [id, names] of BOOKS) for (const n of names) ID_BY_NAME.set(n.toLowerCase(), id)

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s')
// Longest names first so "1 John" wins over "John" and "Song of Songs" over "Song".
const NAME_PATTERN = [...ID_BY_NAME.keys()]
  .sort((a, b) => b.length - a.length)
  .map(escape)
  .join('|')

// Book, optional period, chapter:verse, optional verse range. Chapter:verse is
// required: "Mark" and "John" alone are too often just names.
export const SCRIPTURE_REF_RE = new RegExp(
  `\\b(${NAME_PATTERN})\\.?\\s(\\d{1,3}):(\\d{1,3})(?:\\s?[–—-]\\s?(\\d{1,3}))?\\b`,
  'gi'
)

export interface ScriptureRef {
  text: string
  bookId: string
  chapter: number
  verse: number
  /** Value for /bible?ref= — "JHN.8.58". */
  ref: string
}

export function bookIdFor(name: string): string | undefined {
  return ID_BY_NAME.get(name.toLowerCase().replace(/\s+/g, ' '))
}

/** Splits text into plain strings and scripture references, in order. */
export function splitScriptureRefs(text: string): Array<string | ScriptureRef> {
  const out: Array<string | ScriptureRef> = []
  let last = 0
  SCRIPTURE_REF_RE.lastIndex = 0
  for (const m of text.matchAll(SCRIPTURE_REF_RE)) {
    const bookId = bookIdFor(m[1])
    if (!bookId) continue
    const start = m.index ?? 0
    if (start > last) out.push(text.slice(last, start))
    const chapter = Number(m[2])
    const verse = Number(m[3])
    out.push({ text: m[0], bookId, chapter, verse, ref: `${bookId}.${chapter}.${verse}` })
    last = start + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** Parses a /bible?ref= value ("JHN.8.58" or "JHN.8"). */
export function parseReaderRef(value: string | null | undefined): { bookId: string; chapter: number; verse?: number } | null {
  const m = value?.match(/^([1-3]?[A-Z]{2,3})\.(\d{1,3})(?:\.(\d{1,3}))?$/i)
  if (!m) return null
  return { bookId: m[1].toUpperCase(), chapter: Number(m[2]), verse: m[3] ? Number(m[3]) : undefined }
}
