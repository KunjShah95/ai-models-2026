export type Access = 'closed' | 'open-weights' | 'open-source';
export type Make = 'text' | 'code' | 'image' | 'video' | 'audio';
export type Checked = 'official' | 'reference' | 'trackers';
export type View = 'ride' | 'map' | 'ring';

export interface Lab {
  key: string;
  name: string;
  color: string;
  colorDark?: string;
  dashed?: boolean;
}

export interface Model {
  name: string;
  lab: string;
  maker?: string;
  date: string;
  monthOnly?: boolean;
  makes: Make[];
  access: Access;
  license?: string;
  tier: 1 | 2 | 3;
  summary: string;
  capabilities?: string[];
  scores?: [string, string][];
  price?: string;
  context?: string;
  source?: string;
  checked: Checked;
}

/** A model with the fields the app derives once at start-up. */
export interface Release extends Model {
  id: number;
  day: number;
  slug: string;
}
