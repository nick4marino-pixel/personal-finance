// Simple line icons (24px grid, 1.8 stroke). Decorative: labels carry the meaning.
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const Svg = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" {...P}><path d={d} /></svg>
);
export const IconHome = () => <Svg d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" />;
export const IconBudget = () => <Svg d="M4 6h16M4 12h16M4 18h10M18 16v4M16 18h4" />;
export const IconSpending = () => <Svg d="M3 7h18v12H3zM3 11h18M7 15h3" />;
export const IconBills = () => <Svg d="M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21zM10 8h4M10 12h4" />;
export const IconMore = () => <Svg d="M5 12h.01M12 12h.01M19 12h.01" />;
export const IconChevron = () => <Svg d="M9 6l6 6-6 6" />;
