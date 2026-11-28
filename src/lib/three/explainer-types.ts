/** Shapes shared by the explainer data and the 3D renderer (no `three` import). */
export interface ExplainerStep {
  title: string;
  body: string;
  /** which nodes are lit at this step */
  active: string[];
  /** which node pairs are drawn at this step */
  edges: [string, string][];
}

export interface ExplainerSpec {
  id: string;
  title: string;
  layout: 'ring' | 'row' | 'column' | 'grid' | 'sphere';
  nodes: { id: string; label: string }[];
  steps: ExplainerStep[];
}
