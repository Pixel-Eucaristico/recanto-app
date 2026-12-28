/**
 * Faixa de atividade do aluno. Exaustiva e sem lacuna — todo aluno cai em exatamente
 * uma. A versão anterior classificava só `<=7d` e `>14d`, então quem estava no meio
 * não aparecia em nenhum contador.
 */
export type ActivityBand = 'active' | 'attention' | 'stale' | 'never';

export const ACTIVITY_BAND_LABELS: Record<ActivityBand, string> = {
  active: 'Ativos (7d)',
  attention: 'Atenção (7-14d)',
  stale: 'Parados (+14d)',
  never: 'Não começaram',
};

/** Classifica pela última atividade. `null` = nunca registrou nada. */
export function activityBand(lastActivityAt: string | null | undefined): ActivityBand {
  if (!lastActivityAt) return 'never';
  const dias = (Date.now() - new Date(lastActivityAt).getTime()) / 86_400_000;
  if (dias <= 7) return 'active';
  if (dias <= 14) return 'attention';
  return 'stale';
}
