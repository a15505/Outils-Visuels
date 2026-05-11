
export type CardSize = 'small' | 'medium' | 'large' | 'xl';

export interface Position {
  x: number;
  y: number;
}

export type AspectRatio = '1:1' | '4:3' | '16:9';

export interface CardData {
  id: string;
  title: string;
  hasTitle: boolean;
  content?: string;
  imageUrl?: string;
  size: CardSize;
  aspectRatio: AspectRatio;
  borderWidth: number;
  titlePadding?: number;
  position: Position;
  connections: string[];
  lockedConnections?: Record<string, { startSide: string, endSide: string }>;
  customWidth?: number;
  customHeight?: number;
  titleFontSize?: number;
  titleColor?: string;
  isTitleBold?: boolean;
}

export type FontSize = 'xs' | 'small' | 'medium' | 'large' | 'xl' | 'xxl' | 'xxxl';
export type FontFamily = 'Arial' | 'Times New Roman' | 'Comic Sans MS' | 'Viga' | 'Ubuntu' | 'Century Gothic';

export interface FloatingLabel {
  id: string;
  text: string;
  position: Position;
  color?: string;
  fontSize?: FontSize;
  fontFamily?: FontFamily;
  isBold?: boolean;
}

export type ShapeType = 'rectangle' | 'circle' | 'token' | 'triangle' | 'arrow' | 'image' | 'line';

export interface ShapeData {
  id: string;
  type: ShapeType;
  color: string;
  position: Position;
  width?: number;
  height?: number;
  rotation?: number;
  imageUrl?: string;
}

export type MarkerType = 'none' | 'arrow' | 'circle';

export interface ShadowSettings {
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
  enabled: boolean;
}

export interface PaperSettings {
  name: string;
  width: number;
  height: number;
}

export type Orientation = 'portrait' | 'landscape';

export interface LogoSettings {
  url: string;
  visible: boolean;
  linkUrl?: string;
}

export interface GalleryImage {
  id: string;
  url: string;
  name: string;
  tags: string[];
  isUserUploaded?: boolean;
  thumbnailUrl?: string;
  category?: string;
}

export interface Sheet {
  id: string;
  name: string;
  cards: CardData[];
  labels: FloatingLabel[];
  canvasState: Record<string, unknown> | null; // Données Fabric.js spécifiques à la feuille
}

export interface AppState {
  title?: string;
  // Legacy support properties (optional now)
  cards?: CardData[];
  labels?: FloatingLabel[];
  canvasState?: Record<string, unknown> | null;

  // New Multi-sheet structure
  sheets: Sheet[];
  activeSheetId?: string;

  // Global Settings
  paper: PaperSettings;
  logo?: LogoSettings;
  gallery?: GalleryImage[];
  isSnappingEnabled?: boolean;
  globalFont?: FontFamily;
  viewMode?: ViewMode;
  editSubMode?: EditSubMode;
  paperType?: PaperType;
  orientation?: Orientation;
}

export enum PaperType {
  LETTER = 'Lettre',
  LEGAL = 'Legal',
  TABLOID = '11x17'
}

export type ViewMode = 'edit' | 'visualize';
export type EditSubMode = 'cards' | 'whiteboard';

export type InteractionMode =
  | 'select'
  | 'draw_mode'
  | 'draw_arrow'
  | 'draw_circle'
  | 'draw_triangle'
  | 'draw_token'
  | 'draw_rectangle';
