/**
 * The ten sounds a first-time conlang maker is nudged to give a letter to first.
 *
 * These are the sounds that appear in (very nearly) every spoken language —
 * three plain stops, two nasals, /s/, /l/ and the three "corner" vowels — so
 * they are a safe, universally-recognisable starting alphabet. (Cross-linguistic
 * frequency: Maddieson, *Patterns of Sounds* / the WALS phoneme-inventory
 * chapters.) A test asserts every one is a real chart symbol.
 *
 * This is guidance only: the page highlights these and shows progress. It cannot
 * create the graphemes in bulk, because a grapheme needs at least one drawn
 * glyph today.
 *
 * @module ipaChart/model/starterSounds
 */

export const STARTER_SOUNDS = ['p', 't', 'k', 'm', 'n', 's', 'l', 'a', 'i', 'u'] as const;

export type StarterSound = (typeof STARTER_SOUNDS)[number];
