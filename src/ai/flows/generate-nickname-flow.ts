'use server';
/**
 * @fileOverview A Genkit flow for generating unique, thematically appropriate nicknames for the Arcane Arena game.
 *
 * - generateNickname - A function that handles the nickname generation process.
 * - GenerateNicknameInput - The input type for the generateNickname function.
 * - GenerateNicknameOutput - The return type for the generateNickname function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateNicknameInputSchema = z.object({
  // No specific input is required as the AI will generate a nickname based on the game's theme.
});
export type GenerateNicknameInput = z.infer<typeof GenerateNicknameInputSchema>;

const GenerateNicknameOutputSchema = z.object({
  nickname: z
    .string()
    .describe('A unique and thematically appropriate nickname for Arcane Arena.'),
});
export type GenerateNicknameOutput = z.infer<typeof GenerateNicknameOutputSchema>;

export async function generateNickname(
  input: GenerateNicknameInput
): Promise<GenerateNicknameOutput> {
  return generateNicknameFlow(input);
}

const generateNicknamePrompt = ai.definePrompt({
  name: 'generateNicknamePrompt',
  input: {schema: GenerateNicknameInputSchema},
  output: {schema: GenerateNicknameOutputSchema},
  prompt: `You are a nickname generator for a multiplayer PvP game called 'Arcane Arena'.

Generate a single, unique, and thematically appropriate nickname.
The game involves battles in a circular arena with magic and combat.
The nickname should be creative, sound powerful or mysterious, and fit a fantasy or arcane theme.
Avoid common real-world names. The nickname should be suitable for a player character.
The nickname must be a single word or a short, hyphenated phrase, maximum of 2 words.

Examples:
ShadowBane
ArcaneWhisper
VoidReaper
FrostWarden
IronClad
ManaSurge
GlyphWeaver`,
});

const generateNicknameFlow = ai.defineFlow(
  {
    name: 'generateNicknameFlow',
    inputSchema: GenerateNicknameInputSchema,
    outputSchema: GenerateNicknameOutputSchema,
  },
  async input => {
    const {output} = await generateNicknamePrompt(input);
    return output!;
  }
);
