import { ABOUT_WVS } from '../core/credits';
import { PAINTING_CAPTIONS } from './captions';

/**
 * Opening credits, confirmed by Ryan (Dec 3 2026).
 * The survey lines are ABOUT_WVS.lines, so the citation is not copied here.
 */
export interface CreditSection {
  heading: string;
  lines: readonly string[];
}

export const OPENING_CREDITS: CreditSection[] = [
  { heading: 'Made by', lines: ['Ryan Cooper Hall'] },
  { heading: 'Paintings', lines: ['Deanna Hart Hall'] },
  { heading: 'On the paintings', lines: PAINTING_CAPTIONS.map((c) => c.text) },
  { heading: 'Voices', lines: ['Character voices made with ElevenLabs'] },
  { heading: 'Music and sound', lines: ['Original music and sound effects made with ElevenLabs, plus a few interface sounds synthesized in code'] },
  { heading: 'Culture research (WVS)', lines: ABOUT_WVS.lines },
  { heading: 'Thanks', lines: ['Thank you to the Hall household, and in particular my beautiful and adoring wife, Deanna Hall.'] },
];

export const CREDITS_TITLE = 'Credits';
export const CREDITS_CONTINUE = 'Continue';
