import { EnemyKind } from './types';

const ENEMY_DIALOGUES: Record<EnemyKind, string[]> = {
  carpincho: ['Tranqui, pa', '¿Un matecito?', 'En skate voy joya'],
  tero: ['¡Kero! ¡Rajá!', '¡Acá mando yo!', '¡Ni te acerques!'],
  paloma: ['¿Tenés miguitas?', 'Currucucú...', '¡Es mi plaza!'],
  cono: ['¡Ojo el bache!', '¡En obra, che!', '¡No me pises!'],
  mosquito: ['¡Bzzz! ¡A picar!', '¿Trajiste off?', '¡Verano porteño!'],
  pichicho: ['¡Guau! ¿Jugamos?', '¿Un mimo, che?', '¡Wof wof!'],
  termo: ['¡Agua caliente!', '¿Amargo o dulce?', '¡Sale un mate!'],
};

export function pickEnemyDialogue(kind: EnemyKind, seedId: number): string {
  const lines = ENEMY_DIALOGUES[kind];
  return lines[Math.abs(seedId) % lines.length];
}
