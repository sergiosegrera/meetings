/** Common words that few of the other languages share. */
const WORDS: Record<string, string> = {
	en: "the and is of to that it you was for this with have they what are not",
	es: "el los las que es y una por para con pero como está muy yo lo del más",
	fr: "le les est et une des que pour dans pas je vous nous avec sur ce c'est mais",
	de: "der die das und ist nicht ein eine ich zu mit auf wir sie für den es auch",
	it: "il che di è una per non sono con gli della ma come questo più ho anche si",
	pt: "o os que é uma não para com mas como você eu do da em muito isso está",
	nl: "de het een en van ik dat niet is op te zijn maar met voor wij ook je",
	pl: "i w nie na się że jest to z do jak ale co tak już po dla jestem",
};
const SCRIPTS: [string, RegExp][] = [
	["ja", /[\u3040-\u30ff]/g],
	["ko", /[\uac00-\ud7af]/g],
	["zh", /[\u4e00-\u9fff]/g],
	["ar", /[\u0600-\u06ff]/g],
	["el", /[\u0370-\u03ff]/g],
	["vi", /[ăđơưạ-ỹ]/g],
];
const SETS = Object.entries(WORDS).map(([code, words]) => [code, new Set(words.split(" "))] as const);

/**
 * The language of a transcript, or null if it's unclear. The model detects it well in
 * longer chunks, but doesn't say which it was, and it needs to be told for short ones.
 */
export function guessLanguage(text: string): string | null {
	const lower = text.toLowerCase();
	for (const [code, script] of SCRIPTS) {
		if ((lower.match(script)?.length ?? 0) > lower.length * 0.1) return code;
	}
	const words = lower.split(/[^\p{L}']+/u).filter(Boolean);
	const [best, second] = SETS.map(([code, common]) => ({
		code,
		hits: words.filter((word) => common.has(word)).length,
	})).sort((a, b) => b.hits - a.hits);
	return best!.hits >= 2 && best!.hits > second!.hits ? best!.code : null;
}
