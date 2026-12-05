export const ENGRAVINGS = {
  'home-lighthouse': { width: 1600, height: 1063 },
  'home-islands': { width: 1600, height: 604 },
  'home-moonset': { width: 1600, height: 795 },
  'pricing-merchant-ship': { width: 1600, height: 795 },
  'docs-chart-table': { width: 1600, height: 795 },
  'blog-logbook': { width: 1600, height: 795 },
  'changelog-shipyard': { width: 1600, height: 795 },
  'integrations-harbour': { width: 1600, height: 795 },
  'security-fort': { width: 1600, height: 795 },
  '404-rowing-boat': { width: 1600, height: 795 },
  'footer-seabed': { width: 1600, height: 604 },
} as const;
export type EngravingName = keyof typeof ENGRAVINGS;
export const FOOTER_ENGRAVING: EngravingName = 'footer-seabed';
