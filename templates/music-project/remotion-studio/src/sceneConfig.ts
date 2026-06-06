export interface SceneConfig {
  id: number;
  name: string;
  start: number;
  end: number;
  videoFile: string;
  sourceDuration: number;
}

export const scenes: SceneConfig[] = [];
