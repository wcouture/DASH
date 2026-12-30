import { Service, signal } from '@angular/core';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const backgroundDesigns = [
  { id: 'solid', label: 'Solid' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'ribbons', label: 'Ribbons' },
  { id: 'bloom', label: 'Bloom' },
] as const;

export const backgroundPalettes = [
  { id: 'lavender', label: 'Lavender', swatch: '#a796e3' },
  { id: 'ocean', label: 'Ocean', swatch: '#72afd9' },
  { id: 'sage', label: 'Sage', swatch: '#7eb49b' },
  { id: 'rose', label: 'Rose', swatch: '#da92a7' },
  { id: 'sand', label: 'Sand', swatch: '#d3ac74' },
] as const;

export interface BackgroundPreference {
  design: typeof backgroundDesigns[number]['id'];
  palette: typeof backgroundPalettes[number]['id'];
}

const storageKey = 'appearance.background';

@Service()
export class BackgroundService {
  private readonly saved = signal<BackgroundPreference | null>(null);
  readonly preference = this.saved.asReadonly();
  private readonly failedToLoad = signal(false);
  readonly loadError = this.failedToLoad.asReadonly();

  async load(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (stored === null) return;

      const [designId, paletteId, ...extra] = stored.split(':');
      const design = backgroundDesigns.find(option => option.id === designId);
      const palette = backgroundPalettes.find(option => option.id === paletteId);
      if (!design || !palette || extra.length) {
        throw new Error('Unrecognized background preference');
      }
      this.saved.set({ design: design.id, palette: palette.id });
    } catch (error) {
      console.error('Failed to load background preference:', error);
      this.failedToLoad.set(true);
    }
  }

  async save(preference: BackgroundPreference | null): Promise<void> {
    if (preference) {
      await AsyncStorage.setItem(storageKey, `${preference.design}:${preference.palette}`);
    } else {
      await AsyncStorage.removeItem(storageKey);
    }
    this.saved.set(preference);
    this.failedToLoad.set(false);
  }
}
