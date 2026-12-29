export const contexts = ['external-deployment', 'internal-deployment', 'training', 'evaluation', 'mixed', 'unknown', 'related-security'] as const;
export const behaviours = ['message-exchange'] as const;
export type Behaviour = typeof behaviours[number];
export const behaviourLabels: Record<Behaviour, string> = { 'message-exchange': 'Message exchange' };
