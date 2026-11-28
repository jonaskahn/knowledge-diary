export interface Hit {
  k: 'question' | 'glossary' | 'table' | 'drill' | 'number' | 'quiz' | 'topic';
  id: string;
  t: string;
  n: string;
  title: string;
  s: string;
  h: string;
}
