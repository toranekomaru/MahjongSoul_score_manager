import type { GameRecord, Rank, RankTier, Room, Rule } from '../types';

export const KOROMO_PLAYER_STORAGE_KEY = 'mahjongsoul_koromo_player_name';
export const MAX_KOROMO_TEXT_LENGTH = 1_000_000; // 1MB
export const MAX_KOROMO_HTML_LENGTH = 2_000_000; // 2MB
const MAX_KOROMO_LINES = 20_000;
const MAX_SEGMENT_LENGTH = 16_000;
const MIN_KOROMO_SCORE = -200_000;
const MAX_KOROMO_SCORE = 300_000;

export interface KoromoParsedPlayer {
  levelTag: string;
  nickname: string;
  score: number;
  seatIndex: number; // 0: 東, 1: 南, 2: 西, 3: 北 (起家順)
}

export interface KoromoRawMatch {
  rowIndex: number;
  modeRaw?: string;
  room?: Room;
  rule?: Rule;
  modeMissing: boolean;
  unsupportedModeLabel?: string;
  listedRank?: Rank;
  players: KoromoParsedPlayer[];
  date: string; // yyyy-mm-dd
  time: string; // HH:mm
  isYearInferred: boolean;
  paipuUuid?: string;
  htmlActivePlayer?: string;
}

export interface KoromoPlayerCandidate {
  nickname: string;
  matchCount: number;
  rankMatchCount: number;
  isHeaderMatch: boolean;
  isHtmlActive: boolean;
}

export interface KoromoParseResult {
  matches: KoromoRawMatch[];
  unsupportedCount: number;
  unsupportedDetails: string[];
  detectedHeaderPlayer?: string;
  playerCandidates: KoromoPlayerCandidate[];
  suggestedPlayer: string | null;
  hasInferredYear: boolean;
  hasMissingMode: boolean;
}

export type DuplicateStatus = 'new' | 'exact' | 'near';

export interface KoromoResolvedCandidate {
  key: string;
  record: GameRecord;
  status: DuplicateStatus;
  matchedExisting?: GameRecord;
  matchReason?: string;
  rankMismatchWarning?: boolean;
  listedRank?: Rank;
  isYearInferred: boolean;
  modeMissing: boolean;
  paipuUuid?: string;
  playerLevelTag: string;
}

interface ParsedModeInfo {
  raw: string;
  supported: boolean;
  room?: Room;
  rule?: Rule;
  unsupportedLabel?: string;
}

type Token =
  | { type: 'mode'; info: ParsedModeInfo }
  | { type: 'rank'; rank: Rank }
  | { type: 'player'; levelTag: string; nickname: string; score: number }
  | { type: 'datetimeFull'; year: number; month: number; day: number; hour: number; minute: number }
  | { type: 'dateShort'; month: number; day: number }
  | { type: 'timeOnly'; hour: number; minute: number }
  | { type: 'other'; text: string };

interface HtmlMatchMeta {
  paipuUuid?: string;
  activePlayer?: string;
  players: { nickname: string; score: number }[];
}

// 牌譜屋のレベルタグ表記（日本語・中国語簡体字・英語）
const LEVEL_TAG_PATTERN =
  '(?:[初士傑杰豪聖圣魂]\\d{0,2}|(?:No|Ad|Ex|Ms|St|Cl)\\d{0,2})';

// 1人のプレイヤーエントリ（[豪2] 名前 [37500]）を安全に抽出する正規表現
// 名前にスペースや [TAG] が含まれていても、次の段位タグ・日時・行末の手前の [数値] にマッチさせる
// ReDoS 対策のため、前後空白と名前本体の境界を \S で分離し、名前長・点数桁数に上限を設ける
const PLAYER_ENTRY_RE = new RegExp(
  `\\[(${LEVEL_TAG_PATTERN})\\][^\\S\\r\\n]+(\\S(?:[^\\r\\n]{0,120}?\\S)?)[^\\S\\r\\n]+\\[(-?\\d{1,7})\\](?=[^\\S\\r\\n]*(?:$|\\[(?:${LEVEL_TAG_PATTERN})\\]|\\d{4}[/-]\\d{1,2}[/-]\\d{1,2}|\\d{1,2}[/-]\\d{1,2}|\\d{1,2}:\\d{2}))`,
  'g'
);

const HEADER_PLAYER_RE = /^\[(JP|CN|EN|TW|KR|未知|Unknown)\]\s+(.+)$/;
const FULL_DATETIME_RE = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})(?::\d{2})?$/;
const SHORT_DATE_RE = /^(\d{1,2})[/-](\d{1,2})$/;
const SHORT_DATETIME_RE = /^(\d{1,2})[/-](\d{1,2})\s+(\d{1,2}):(\d{2})$/;
const TIME_ONLY_RE = /^(\d{1,2}):(\d{2})(?::\d{2})?$/;

const SUPPORTED_MODE_MAP: Record<string, { room: Room; rule: Rule }> = {
  // 日本語・中国語（牌譜屋 gameModeShort）
  玉: { room: '玉の間', rule: '東南' },
  玉南: { room: '玉の間', rule: '東南' },
  玉の間: { room: '玉の間', rule: '東南' },
  '玉の間(東南)': { room: '玉の間', rule: '東南' },
  玉東: { room: '玉の間', rule: '東風' },
  玉东: { room: '玉の間', rule: '東風' },
  '玉の間(東風)': { room: '玉の間', rule: '東風' },
  王座: { room: '王座の間', rule: '東南' },
  王座南: { room: '王座の間', rule: '東南' },
  王座の間: { room: '王座の間', rule: '東南' },
  '王座の間(東南)': { room: '王座の間', rule: '東南' },
  王東: { room: '王座の間', rule: '東風' },
  王东: { room: '王座の間', rule: '東風' },
  王座東: { room: '王座の間', rule: '東風' },
  王座东: { room: '王座の間', rule: '東風' },
  '王座の間(東風)': { room: '王座の間', rule: '東風' },
  // 英語（牌譜屋 en.json gameModeShort / default）
  jad: { room: '玉の間', rule: '東南' },
  jade: { room: '玉の間', rule: '東南' },
  'jade south': { room: '玉の間', rule: '東南' },
  'jad e': { room: '玉の間', rule: '東風' },
  'jade east': { room: '玉の間', rule: '東風' },
  thr: { room: '王座の間', rule: '東南' },
  throne: { room: '王座の間', rule: '東南' },
  'throne south': { room: '王座の間', rule: '東南' },
  'thr e': { room: '王座の間', rule: '東風' },
  'throne east': { room: '王座の間', rule: '東風' },
};

const UNSUPPORTED_MODE_MAP: Record<string, string> = {
  金: '金の間（東南）',
  金南: '金の間（東南）',
  金東: '金の間（東風）',
  金东: '金の間（東風）',
  gld: '金の間（東南）',
  gold: '金の間（東南）',
  'gld e': '金の間（東風）',
  'gold east': '金の間（東風）',
  天: '天の間（東南）',
  天東: '天の間（東風）',
  天东: '天の間（東風）',
  hb: '天の間（東南）',
  heavens: '天の間（東南）',
  'hb e': '天の間（東風）',
  'heavens east': '天の間（東風）',
  三金: '三麻・金の間',
  三玉: '三麻・玉の間',
  三王座: '三麻・王座の間',
  三金東: '三麻・金の間（東）',
  三玉東: '三麻・玉の間（東）',
  三王東: '三麻・王座の間（東）',
  三金东: '三麻・金の間（東）',
  三玉东: '三麻・玉の間（東）',
  三王东: '三麻・王座の間（東）',
};

const RANK_LABEL_MAP: Record<string, Rank> = {
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  一位: 1,
  二位: 2,
  三位: 3,
  四位: 4,
  '１': 1,
  '２': 2,
  '３': 3,
  '４': 4,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '1st': 1,
  '2nd': 2,
  '3rd': 3,
  '4th': 4,
};

function getOwnMapValue<T>(map: Record<string, T>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;
}

function isValidKoromoScore(score: number): boolean {
  return Number.isSafeInteger(score) && score >= MIN_KOROMO_SCORE && score <= MAX_KOROMO_SCORE;
}

function parseModeToken(raw: string): ParsedModeInfo | null {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  const sup = getOwnMapValue(SUPPORTED_MODE_MAP, trimmed) ?? getOwnMapValue(SUPPORTED_MODE_MAP, lower);
  if (sup) {
    return { raw: trimmed, supported: true, room: sup.room, rule: sup.rule };
  }
  const unsup =
    getOwnMapValue(UNSUPPORTED_MODE_MAP, trimmed) ?? getOwnMapValue(UNSUPPORTED_MODE_MAP, lower);
  if (unsup) {
    return { raw: trimmed, supported: false, unsupportedLabel: unsup };
  }
  return null;
}

function parseRankToken(raw: string): Rank | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return (
    getOwnMapValue(RANK_LABEL_MAP, trimmed) ??
    getOwnMapValue(RANK_LABEL_MAP, trimmed.toLowerCase()) ??
    null
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function formatHm(hour: number, minute: number): string {
  return `${pad2(hour)}:${pad2(minute)}`;
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

function isValidTime(hour: number, minute: number): boolean {
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

/**
 * 牌譜屋本家（record.ts）と同一の順位計算：
 * 最終点数の降順、同点時は座席（起家＝0番目）が早い方が上位。
 */
export function computeSeatRanks(players: KoromoParsedPlayer[]): Map<number, Rank> {
  const indexed = players.map((p, idx) => ({ p, idx }));
  indexed.sort((a, b) => {
    if (b.p.score !== a.p.score) return b.p.score - a.p.score;
    return a.idx - b.idx;
  });
  const rankBySeat = new Map<number, Rank>();
  indexed.forEach((item, pos) => {
    rankBySeat.set(item.p.seatIndex, (pos + 1) as Rank);
  });
  return rankBySeat;
}

function tokenizeLine(line: string): Token[] {
  const tokens: Token[] = [];
  const segments = line.split('\t').map((s) => s.trim()).filter(Boolean);

  for (const seg of segments) {
    if (seg.length > MAX_SEGMENT_LENGTH) {
      continue;
    }
    PLAYER_ENTRY_RE.lastIndex = 0;
    const matches = Array.from(seg.matchAll(PLAYER_ENTRY_RE));
    if (matches.length > 0) {
      let cursor = 0;
      for (const m of matches) {
        const start = m.index ?? 0;
        const prefix = seg.slice(cursor, start).trim();
        if (prefix) {
          tokens.push(...tokenizePlainSegment(prefix));
        }
        const score = Number(m[3]);
        if (isValidKoromoScore(score)) {
          tokens.push({
            type: 'player',
            levelTag: m[1],
            nickname: m[2].trim(),
            score,
          });
        }
        cursor = start + m[0].length;
      }
      const suffix = seg.slice(cursor).trim();
      if (suffix) {
        tokens.push(...tokenizePlainSegment(suffix));
      }
    } else {
      tokens.push(...tokenizePlainSegment(seg));
    }
  }
  return tokens;
}

function tokenizePlainSegment(seg: string): Token[] {
  const trimmed = seg.trim();
  if (!trimmed) return [];

  // 完全日時: 2026/12/25 23:15
  const fullDt = trimmed.match(FULL_DATETIME_RE);
  if (fullDt) {
    const year = Number(fullDt[1]);
    const month = Number(fullDt[2]);
    const day = Number(fullDt[3]);
    const hour = Number(fullDt[4]);
    const minute = Number(fullDt[5]);
    if (isValidCalendarDate(year, month, day) && isValidTime(hour, minute)) {
      return [{ type: 'datetimeFull', year, month, day, hour, minute }];
    }
  }

  // 年省略日時（1行に並ぶ場合）: 12/25 23:15
  const shortDt = trimmed.match(SHORT_DATETIME_RE);
  if (shortDt) {
    const month = Number(shortDt[1]);
    const day = Number(shortDt[2]);
    const hour = Number(shortDt[3]);
    const minute = Number(shortDt[4]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && isValidTime(hour, minute)) {
      return [
        { type: 'dateShort', month, day },
        { type: 'timeOnly', hour, minute },
      ];
    }
  }

  // モード単独
  const modeInfo = parseModeToken(trimmed);
  if (modeInfo) {
    return [{ type: 'mode', info: modeInfo }];
  }

  // 順位単独
  const rank = parseRankToken(trimmed);
  if (rank !== null) {
    return [{ type: 'rank', rank }];
  }

  // 年省略日付（単独行）: 12/25
  const shortDate = trimmed.match(SHORT_DATE_RE);
  if (shortDate) {
    const month = Number(shortDate[1]);
    const day = Number(shortDate[2]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return [{ type: 'dateShort', month, day }];
    }
  }

  // 時刻（単独行）: 23:15
  const timeOnly = trimmed.match(TIME_ONLY_RE);
  if (timeOnly) {
    const hour = Number(timeOnly[1]);
    const minute = Number(timeOnly[2]);
    if (isValidTime(hour, minute)) {
      return [{ type: 'timeOnly', hour, minute }];
    }
  }

  // 「玉 一」のようにモードと順位が空白区切りで1セグメントにまとまったケース
  const spaceParts = trimmed.split(/\s+/);
  if (spaceParts.length === 2) {
    const m = parseModeToken(spaceParts[0]);
    const r = parseRankToken(spaceParts[1]);
    if (m && r !== null) {
      return [
        { type: 'mode', info: m },
        { type: 'rank', rank: r },
      ];
    }
  }
  if (spaceParts.length === 3) {
    // 例: "Jad E １" / "Thr E ２"
    const m = parseModeToken(`${spaceParts[0]} ${spaceParts[1]}`);
    const r = parseRankToken(spaceParts[2]);
    if (m && r !== null) {
      return [
        { type: 'mode', info: m },
        { type: 'rank', rank: r },
      ];
    }
  }

  return [{ type: 'other', text: trimmed }];
}

/**
 * クリップボードの HTML が利用可能な場合、対局リンクの paipu UUID と
 * 自分自身（AIレビューアイコン付き／プレイヤー詳細アイコンなし）を安全に抽出する。
 */
function isAiReviewHref(href: string): boolean {
  try {
    const url = new URL(href, 'https://amae-koromo.sapk.ch');
    return url.hostname === 'mjai.ekyu.moe' || url.hostname === 'riichi.miai.moe';
  } catch {
    return false;
  }
}

function extractHtmlMeta(htmlText?: string): HtmlMatchMeta[] {
  if (!htmlText || htmlText.length > MAX_KOROMO_HTML_LENGTH || typeof DOMParser === 'undefined') {
    return [];
  }
  try {
    const doc = new DOMParser().parseFromString(htmlText, 'text/html');
    const anchors = Array.from(doc.querySelectorAll('a[href]'));
    const metas: HtmlMatchMeta[] = [];
    let currentPlayers: { nickname: string; score: number; paipuUuid?: string; isActive: boolean }[] = [];

    const flush = () => {
      if (currentPlayers.length >= 3) {
        const uuid = currentPlayers.find((p) => p.paipuUuid)?.paipuUuid;
        const active = currentPlayers.find((p) => p.isActive)?.nickname;
        metas.push({
          paipuUuid: uuid,
          activePlayer: active,
          players: currentPlayers.map(({ nickname, score }) => ({ nickname, score })),
        });
      }
      currentPlayers = [];
    };

    for (const a of anchors) {
      const text = (a.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (!text || text.length > MAX_SEGMENT_LENGTH) continue;
      PLAYER_ENTRY_RE.lastIndex = 0;
      const m = PLAYER_ENTRY_RE.exec(text);
      if (!m) continue;

      const nickname = m[2].trim();
      const score = Number(m[3]);
      if (!isValidKoromoScore(score)) continue;
      const href = a.getAttribute('href') ?? '';
      let paipuUuid: string | undefined;

      const paipuMatch = href.match(/[?&]paipu=([0-9a-zA-Z_-]+?)(?:_a\d+)?(?:&|$)/);
      if (paipuMatch) {
        paipuUuid = paipuMatch[1];
      } else {
        const maskedMatch = href.match(/\/view_game\/[^/]+\/\d+\/([0-9a-zA-Z_-]+)/);
        if (maskedMatch) {
          paipuUuid = maskedMatch[1];
        }
      }

      const parent = a.parentElement;
      let isActive = false;
      if (parent) {
        const siblingHrefs = Array.from(parent.querySelectorAll('a[href]'))
          .filter((el) => el !== a)
          .map((el) => el.getAttribute('href') ?? '');
        const hasAiReview = siblingHrefs.some(isAiReviewHref);
        const hasPlayerDetail = siblingHrefs.some((h) => h.includes('/player/'));
        if (hasAiReview && !hasPlayerDetail) {
          isActive = true;
        }
      }

      const prevUuid = currentPlayers[0]?.paipuUuid;
      if (
        currentPlayers.length >= 4 ||
        (paipuUuid && prevUuid && paipuUuid !== prevUuid)
      ) {
        flush();
      }
      currentPlayers.push({ nickname, score, paipuUuid, isActive });
    }
    flush();
    return metas;
  } catch {
    return [];
  }
}

function buildPlayerSignature(players: { nickname: string; score: number }[]): string {
  return players.map((p) => `${p.nickname}#${p.score}`).join('|');
}

/**
 * 雀魂牌譜屋のコピーテキスト（および任意のHTML）を解析する。
 */
export function parseKoromoClipboard(
  plainText: string,
  htmlText?: string,
  options?: { referenceYear?: number; now?: Date }
): KoromoParseResult {
  const now = options?.now ?? new Date();
  const baseYear = options?.referenceYear ?? now.getFullYear();

  const boundedText =
    plainText.length > MAX_KOROMO_TEXT_LENGTH ? plainText.slice(0, MAX_KOROMO_TEXT_LENGTH) : plainText;
  const normalized = boundedText.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n').slice(0, MAX_KOROMO_LINES);

  // ページ全体コピー時のヘッダー（例: "[JP] 雀魂太郎"）からプレイヤー名候補を検出
  let detectedHeaderPlayer: string | undefined;
  for (const rawLine of lines.slice(0, 60)) {
    const trimmed = rawLine.trim();
    const hm = trimmed.match(HEADER_PLAYER_RE);
    if (hm) {
      detectedHeaderPlayer = hm[2].trim();
      break;
    }
  }

  // 全行をトークン列に変換
  const tokens: Token[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    tokens.push(...tokenizeLine(line));
  }

  // HTML からの補助メタデータ（paipuUuid, activePlayer）をプレイヤー組み合わせキーで索引化
  const htmlMetas = extractHtmlMeta(htmlText);
  const htmlMetaBySig = new Map<string, HtmlMatchMeta[]>();
  for (const meta of htmlMetas) {
    const sig = buildPlayerSignature(meta.players);
    const list = htmlMetaBySig.get(sig) ?? [];
    list.push(meta);
    htmlMetaBySig.set(sig, list);
  }

  const matches: KoromoRawMatch[] = [];
  let unsupportedCount = 0;
  const unsupportedDetailCounts = new Map<string, number>();

  const addUnsupported = (label: string) => {
    unsupportedCount += 1;
    unsupportedDetailCounts.set(label, (unsupportedDetailCounts.get(label) ?? 0) + 1);
  };

  // モバイル表示（年なし M/D）での年越し自動推定用カーソル
  let inferredYearCursor = baseYear;
  let prevInferredMonthDay: number | null = null;
  let hasInferredYear = false;
  let hasMissingMode = false;

  let pendingMode: ParsedModeInfo | undefined;
  let pendingRank: Rank | undefined;

  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];

    if (tok.type === 'mode') {
      pendingMode = tok.info;
      pendingRank = undefined;
      i += 1;
      continue;
    }

    if (tok.type === 'rank') {
      pendingRank = tok.rank;
      i += 1;
      continue;
    }

    if (tok.type === 'player') {
      const group: KoromoParsedPlayer[] = [];
      while (i < tokens.length && tokens[i].type === 'player' && group.length < 4) {
        const pt = tokens[i];
        if (pt.type === 'player') {
          group.push({
            levelTag: pt.levelTag,
            nickname: pt.nickname,
            score: pt.score,
            seatIndex: group.length,
          });
        }
        i += 1;
      }

      // 直後の日時トークンを探す（間に余計なテキストがあっても最大2トークン先読み）
      let dateStr: string | null = null;
      let timeStr: string | null = null;
      let isYearInferred = false;

      let lookahead = i;
      let consumedUntil = i;
      while (lookahead < tokens.length && lookahead < i + 3) {
        const nextTok = tokens[lookahead];
        if (nextTok.type === 'datetimeFull') {
          dateStr = formatYmd(nextTok.year, nextTok.month, nextTok.day);
          timeStr = formatHm(nextTok.hour, nextTok.minute);
          inferredYearCursor = nextTok.year;
          prevInferredMonthDay = nextTok.month * 100 + nextTok.day;
          consumedUntil = lookahead + 1;
          break;
        }
        if (nextTok.type === 'dateShort') {
          const afterDate = tokens[lookahead + 1];
          if (afterDate && afterDate.type === 'timeOnly') {
            const md = nextTok.month * 100 + nextTok.day;
            if (prevInferredMonthDay === null) {
              const todayMd = (now.getMonth() + 1) * 100 + now.getDate() + 1;
              if (options?.referenceYear === undefined && md > todayMd) {
                inferredYearCursor = baseYear - 1;
              }
            } else if (md > prevInferredMonthDay + 15) {
              inferredYearCursor -= 1;
            }
            prevInferredMonthDay = md;
            dateStr = formatYmd(inferredYearCursor, nextTok.month, nextTok.day);
            timeStr = formatHm(afterDate.hour, afterDate.minute);
            isYearInferred = true;
            consumedUntil = lookahead + 2;
            break;
          }
        }
        if (nextTok.type === 'mode' || nextTok.type === 'player') {
          break;
        }
        lookahead += 1;
      }
      i = consumedUntil;

      if (!dateStr || !timeStr) {
        pendingMode = undefined;
        pendingRank = undefined;
        continue;
      }

      if (group.length === 3) {
        addUnsupported('三人麻雀');
        pendingMode = undefined;
        pendingRank = undefined;
        continue;
      }

      if (group.length !== 4) {
        pendingMode = undefined;
        pendingRank = undefined;
        continue;
      }

      if (pendingMode && !pendingMode.supported) {
        addUnsupported(pendingMode.unsupportedLabel ?? pendingMode.raw);
        pendingMode = undefined;
        pendingRank = undefined;
        continue;
      }

      const sig = buildPlayerSignature(group);
      const htmlQueue = htmlMetaBySig.get(sig);
      const htmlMeta = htmlQueue && htmlQueue.length > 0 ? htmlQueue.shift() : undefined;

      if (isYearInferred) hasInferredYear = true;
      const modeMissing = !pendingMode;
      if (modeMissing) hasMissingMode = true;

      matches.push({
        rowIndex: matches.length,
        modeRaw: pendingMode?.raw,
        room: pendingMode?.room,
        rule: pendingMode?.rule,
        modeMissing,
        listedRank: pendingRank,
        players: group,
        date: dateStr,
        time: timeStr,
        isYearInferred,
        paipuUuid: htmlMeta?.paipuUuid,
        htmlActivePlayer: htmlMeta?.activePlayer,
      });

      pendingMode = undefined;
      pendingRank = undefined;
      continue;
    }

    // ヘッダー見出し・統計テキストなどが挟まったら、手前のフィルタ文字等の誤紐付けを防ぐためリセット
    if (tok.type === 'other') {
      pendingMode = undefined;
      pendingRank = undefined;
    }
    i += 1;
  }

  // プレイヤー候補の集計（出現回数・順位列との一致数・ヘッダー一致・HTMLアクティブ一致）
  const candidateMap = new Map<string, KoromoPlayerCandidate>();
  for (const m of matches) {
    const rankBySeat = computeSeatRanks(m.players);
    const seenInMatch = new Set<string>();
    for (const p of m.players) {
      if (seenInMatch.has(p.nickname)) continue;
      seenInMatch.add(p.nickname);
      const cur = candidateMap.get(p.nickname) ?? {
        nickname: p.nickname,
        matchCount: 0,
        rankMatchCount: 0,
        isHeaderMatch: detectedHeaderPlayer === p.nickname,
        isHtmlActive: false,
      };
      cur.matchCount += 1;
      if (m.listedRank !== undefined && rankBySeat.get(p.seatIndex) === m.listedRank) {
        cur.rankMatchCount += 1;
      }
      if (m.htmlActivePlayer === p.nickname) {
        cur.isHtmlActive = true;
      }
      candidateMap.set(p.nickname, cur);
    }
  }

  const playerCandidates = Array.from(candidateMap.values()).sort((a, b) => {
    if (a.isHtmlActive !== b.isHtmlActive) return a.isHtmlActive ? -1 : 1;
    if (a.isHeaderMatch !== b.isHeaderMatch) return a.isHeaderMatch ? -1 : 1;
    if (b.matchCount !== a.matchCount) return b.matchCount - a.matchCount;
    if (b.rankMatchCount !== a.rankMatchCount) return b.rankMatchCount - a.rankMatchCount;
    return a.nickname.localeCompare(b.nickname);
  });

  // 対象プレイヤーの自動推定
  let suggestedPlayer: string | null = null;
  if (playerCandidates.length > 0) {
    const top = playerCandidates[0];
    const second = playerCandidates[1];
    const saved = loadSavedKoromoPlayer();

    if (top.isHtmlActive) {
      suggestedPlayer = top.nickname;
    } else if (top.isHeaderMatch) {
      suggestedPlayer = top.nickname;
    } else if (saved && candidateMap.has(saved)) {
      suggestedPlayer = saved;
    } else if (
      matches.length >= 2 &&
      top.matchCount === matches.length &&
      (!second || second.matchCount < matches.length)
    ) {
      suggestedPlayer = top.nickname;
    } else if (
      matches.length >= 1 &&
      top.rankMatchCount === matches.length &&
      (!second || second.rankMatchCount < matches.length)
    ) {
      suggestedPlayer = top.nickname;
    } else if (matches.length >= 2 && (!second || top.matchCount > second.matchCount)) {
      suggestedPlayer = top.nickname;
    }
  }

  const unsupportedDetails = Array.from(unsupportedDetailCounts.entries()).map(
    ([label, count]) => `${label} ${count}件`
  );

  return {
    matches,
    unsupportedCount,
    unsupportedDetails,
    detectedHeaderPlayer,
    playerCandidates,
    suggestedPlayer,
    hasInferredYear,
    hasMissingMode,
  };
}

function toEpochMinutes(date: string, time?: string): number | null {
  if (!time) return null;
  const dm = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const tm = time.match(/^(\d{2}):(\d{2})/);
  if (!dm || !tm) return null;
  const dt = new Date(
    Number(dm[1]),
    Number(dm[2]) - 1,
    Number(dm[3]),
    Number(tm[1]),
    Number(tm[2]),
    0,
    0
  );
  if (Number.isNaN(dt.getTime())) return null;
  return Math.floor(dt.getTime() / 60000);
}

/**
 * 牌譜屋レベルタグから本アプリの RankTier へベストエフォート変換（初期値補助用）
 * ※最終的な startRank/endRank は useGameData 側で初期設定から全件再計算される。
 */
function levelTagToRankTier(tag: string, fallback: RankTier): RankTier {
  const m = tag.match(/^(豪|聖|圣|Ms|St)(\d)$/);
  if (!m) return fallback;
  const num = Number(m[2]);
  if (num < 1 || num > 3) return fallback;
  if (m[1] === '豪' || m[1] === 'Ms') {
    return `雀豪${num}` as RankTier;
  }
  return `雀聖${num}` as RankTier;
}

/**
 * 解析済みの対局一覧を対象プレイヤー視点の GameRecord 候補へ変換し、
 * 既存レコードとの重複チェック（完全一致 / 手入力との近接一致）を行う。
 */
export function resolveKoromoCandidates(
  parsed: KoromoParseResult,
  targetNickname: string,
  existingRecords: GameRecord[],
  options: {
    fallbackRoom: Room;
    fallbackRule: Rule;
    currentRank: RankTier;
  }
): KoromoResolvedCandidate[] {
  const trimmedName = targetNickname.trim();
  if (!trimmedName) return [];

  const existingById = new Map<string, GameRecord>();
  const existingByExactKey = new Map<string, GameRecord>();
  for (const rec of existingRecords) {
    existingById.set(rec.id, rec);
    if (rec.time) {
      const ek = `${rec.date}|${rec.time}|${rec.room}|${rec.rule}|${rec.rank}|${rec.finalScore}`;
      if (!existingByExactKey.has(ek)) {
        existingByExactKey.set(ek, rec);
      }
    }
  }

  const seenBatchKeys = new Set<string>();
  const matchedNearExistingIds = new Set<string>();
  const results: KoromoResolvedCandidate[] = [];

  for (const m of parsed.matches) {
    const targetPlayer = m.players.find((p) => p.nickname === trimmedName);
    if (!targetPlayer) continue;

    const room: Room = m.room ?? options.fallbackRoom;
    const rule: Rule = m.rule ?? options.fallbackRule;
    const rankBySeat = computeSeatRanks(m.players);
    const rank = rankBySeat.get(targetPlayer.seatIndex) ?? 4;
    const finalScore = targetPlayer.score;

    const roomCode = room === '玉の間' ? 'jade' : 'throne';
    const ruleCode = rule === '東南' ? 's' : 'e';
    const deterministicId = m.paipuUuid
      ? `koromo:${m.paipuUuid}`
      : `koromo:${m.date}_${m.time}_${roomCode}_${ruleCode}_${rank}_${finalScore}`;

    // 同一ペースト内の重複行は除外（UUID一致・日時成績一致の両方で判定）
    const fpKey = `fp:${m.date}|${m.time}|${room}|${rule}|${rank}|${finalScore}`;
    const uuidKey = m.paipuUuid ? `uuid:${m.paipuUuid}` : null;
    if (seenBatchKeys.has(fpKey) || (uuidKey && seenBatchKeys.has(uuidKey))) continue;
    seenBatchKeys.add(fpKey);
    if (uuidKey) seenBatchKeys.add(uuidKey);

    const exactKey = `${m.date}|${m.time}|${room}|${rule}|${rank}|${finalScore}`;

    let status: DuplicateStatus = 'new';
    let matchedExisting: GameRecord | undefined;
    let matchReason: string | undefined;

    if (existingById.has(deterministicId)) {
      status = 'exact';
      matchedExisting = existingById.get(deterministicId);
      matchReason = '登録済み（ID一致）';
    } else if (existingByExactKey.has(exactKey)) {
      status = 'exact';
      matchedExisting = existingByExactKey.get(exactKey);
      matchReason = '登録済み（日時・成績一致）';
    } else {
      // 手入力データ（終了時刻入力）との近接一致チェック（±90分以内、または時刻なし同日一致）
      const candMin = toEpochMinutes(m.date, m.time);
      for (const ex of existingRecords) {
        if (matchedNearExistingIds.has(ex.id)) continue;
        if (
          ex.room !== room ||
          ex.rule !== rule ||
          ex.rank !== rank ||
          ex.finalScore !== finalScore
        ) {
          continue;
        }
        if (!ex.time) {
          if (ex.date === m.date) {
            status = 'near';
            matchedExisting = ex;
            matchedNearExistingIds.add(ex.id);
            matchReason = '同日の既存記録（時刻未設定）と成績一致';
            break;
          }
          continue;
        }
        const exMin = toEpochMinutes(ex.date, ex.time);
        if (candMin !== null && exMin !== null) {
          const diffMin = exMin - candMin;
          if (Math.abs(diffMin) <= 90) {
            status = 'near';
            matchedExisting = ex;
            matchedNearExistingIds.add(ex.id);
            const sign = diffMin >= 0 ? `+${diffMin}` : `${diffMin}`;
            matchReason = `既存記録（${ex.date} ${ex.time} / 差 ${sign}分）と成績一致`;
            break;
          }
        }
      }
    }

    const rankMismatchWarning =
      m.listedRank !== undefined && m.listedRank !== rank;

    const inferredTier = levelTagToRankTier(targetPlayer.levelTag, options.currentRank);

    const record: GameRecord = {
      id: deterministicId,
      date: m.date,
      time: m.time,
      rank,
      finalScore,
      rule,
      room,
      startRank: inferredTier,
      pointChanged: 0,
      endRank: inferredTier,
      endRankPt: 0,
    };

    results.push({
      key: deterministicId,
      record,
      status,
      matchedExisting,
      matchReason,
      rankMismatchWarning,
      listedRank: m.listedRank,
      isYearInferred: m.isYearInferred,
      modeMissing: m.modeMissing,
      paipuUuid: m.paipuUuid,
      playerLevelTag: targetPlayer.levelTag,
    });
  }

  return results;
}

export function loadSavedKoromoPlayer(): string {
  try {
    return localStorage.getItem(KOROMO_PLAYER_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveKoromoPlayer(nickname: string): void {
  const trimmed = nickname.trim();
  if (!trimmed) return;
  try {
    localStorage.setItem(KOROMO_PLAYER_STORAGE_KEY, trimmed);
  } catch {
    /* ignore storage errors */
  }
}