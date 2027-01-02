import { Service, signal } from '@angular/core';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ambientTracks, type AmbientTrack } from './ambient-tracks';

export const backgroundDesigns = [
  { id: 'solid', label: 'Solid' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'ribbons', label: 'Ribbons' },
  { id: 'bloom', label: 'Bloom' },
  { id: 'dots', label: 'Polka Dots' },
  { id: 'grid', label: 'Graph Paper' },
  { id: 'stripes', label: 'Pinstripes' },
  { id: 'checks', label: 'Checkerboard' },
  { id: 'steps', label: 'Terraces' },
  { id: 'tiles', label: 'Diamond Tiles' },
  { id: 'confetti', label: 'Confetti' },
  { id: 'waves', label: 'Shoreline' },
] as const;

export const backgroundScenes = [
  { id: 'window', label: 'Open Window' },
  { id: 'rain', label: 'Rainy Window' },
  { id: 'moon', label: 'Moonlit Window' },
] as const;

export const backgroundPalettes = [
  { id: 'lavender', label: 'Lavender', swatch: '#a796e3', light: ['#f5f0ff', '#e7dafa'], dark: ['#191428', '#28203c'] },
  { id: 'ocean', label: 'Ocean', swatch: '#72afd9', light: ['#edf7ff', '#d3eaf9'], dark: ['#101c2a', '#192e43'] },
  { id: 'sage', label: 'Sage', swatch: '#7eb49b', light: ['#eef8f1', '#d8eee0'], dark: ['#101f1b', '#1d3129'] },
  { id: 'rose', label: 'Rose', swatch: '#da92a7', light: ['#fff1f4', '#f9dce6'], dark: ['#231521', '#372333'] },
  { id: 'sand', label: 'Sand', swatch: '#d3ac74', light: ['#fcf5e9', '#f1e4c9'], dark: ['#211b15', '#33291e'] },
  { id: 'peach', label: 'Peach', swatch: '#e69576', light: ['#fff2e9', '#f9ddcb'], dark: ['#251a17', '#3a2721'] },
  { id: 'apricot', label: 'Apricot', swatch: '#edaa59', light: ['#fff4e4', '#fbe5c2'], dark: ['#231b13', '#392a1b'] },
  { id: 'honey', label: 'Honey', swatch: '#d7ae49', light: ['#fff8df', '#f6edbe'], dark: ['#211d11', '#342c19'] },
  { id: 'olive', label: 'Olive', swatch: '#a3a55d', light: ['#f5f6e5', '#e8ebcb'], dark: ['#1b2014', '#2a331d'] },
  { id: 'mint', label: 'Mint', swatch: '#66c4a4', light: ['#ebfbf5', '#cfeee2'], dark: ['#10211d', '#16392f'] },
  { id: 'fern', label: 'Fern', swatch: '#6f9e66', light: ['#eff8eb', '#dbeed3'], dark: ['#152113', '#253820'] },
  { id: 'lagoon', label: 'Lagoon', swatch: '#57ada9', light: ['#e9f9f8', '#cdece9'], dark: ['#102123', '#18373a'] },
  { id: 'glacier', label: 'Glacier', swatch: '#8ac1de', light: ['#edfafe', '#d7f0fa'], dark: ['#101e27', '#1b3341'] },
  { id: 'denim', label: 'Denim', swatch: '#6f89ba', light: ['#edf2fb', '#dae3f5'], dark: ['#161d2e', '#23314b'] },
  { id: 'slate', label: 'Slate', swatch: '#8797ac', light: ['#eff3f7', '#dde5ed'], dark: ['#161c24', '#273342'] },
  { id: 'iris', label: 'Iris', swatch: '#8e8edc', light: ['#f0efff', '#dfdffa'], dark: ['#191829', '#29294a'] },
  { id: 'orchid', label: 'Orchid', swatch: '#ba86ce', light: ['#faf1ff', '#f0dff8'], dark: ['#201529', '#352043'] },
  { id: 'plum', label: 'Plum', swatch: '#a877a4', light: ['#f8eff8', '#ecdced'], dark: ['#251824', '#3a293d'] },
  { id: 'berry', label: 'Berry', swatch: '#cc78a2', light: ['#fff0f8', '#f7d9ec'], dark: ['#281625', '#402039'] },
  { id: 'coral', label: 'Coral', swatch: '#df867f', light: ['#fff0ef', '#f8dbd9'], dark: ['#261818', '#402625'] },
  { id: 'clay', label: 'Clay', swatch: '#bd8b79', light: ['#faf0eb', '#efdfd6'], dark: ['#231b19', '#392b25'] },
  { id: 'cocoa', label: 'Cocoa', swatch: '#a98b76', light: ['#f7f0e9', '#e9dfd4'], dark: ['#211a17', '#352923'] },
  { id: 'linen', label: 'Linen', swatch: '#b7ab91', light: ['#f9f7ef', '#eae5d8'], dark: ['#201e18', '#332e25'] },
  { id: 'mist', label: 'Mist', swatch: '#a2a3ae', light: ['#f3f4f8', '#e4e6ed'], dark: ['#1b1c22', '#2c2f38'] },
] as const;

export interface BackgroundPreference {
  design: typeof backgroundDesigns[number]['id'] | typeof backgroundScenes[number]['id'];
  palette: typeof backgroundPalettes[number]['id'];
}

export interface StylePreference {
  background: BackgroundPreference | null;
  motion: boolean;
  music: AmbientTrack;
}

const defaultStyle: StylePreference = { background: null, motion: true, music: 'off' };
const storageKey = 'appearance.background';

@Service()
export class BackgroundService {
  private readonly saved = signal(defaultStyle);
  readonly preference = this.saved.asReadonly();
  readonly musicPreview = signal<AmbientTrack | null>(null);
  private readonly failedToLoad = signal(false);
  readonly loadError = this.failedToLoad.asReadonly();

  async load(): Promise<void> {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (stored === null) return;

      const [designId, paletteId, motion = 'motion', trackId = 'off', ...extra] = stored.split(':');
      const design = [...backgroundDesigns, ...backgroundScenes].find(option => option.id === designId);
      const palette = backgroundPalettes.find(option => option.id === paletteId);
      const background = design && palette ? { design: design.id, palette: palette.id } : null;
      const track = ambientTracks.find(option => option.id === trackId);
      if ((!background && !(designId === 'default' && paletteId === 'default'))
          || !track || (motion !== 'motion' && motion !== 'still') || extra.length) {
        throw new Error('Unrecognized background preference');
      }
      this.saved.set({ background, motion: motion === 'motion', music: track.id });
    } catch (error) {
      console.error('Failed to load background preference:', error);
      this.failedToLoad.set(true);
    }
  }

  async save(preference: StylePreference): Promise<void> {
    const { background, motion, music } = preference;
    const visual = background ? `${background.design}:${background.palette}` : 'default:default';
    if (!motion || music !== 'off') {
      await AsyncStorage.setItem(storageKey, `${visual}:${motion ? 'motion' : 'still'}:${music}`);
    } else if (background) {
      await AsyncStorage.setItem(storageKey, visual);
    } else {
      await AsyncStorage.removeItem(storageKey);
    }
    this.saved.set(preference);
    this.failedToLoad.set(false);
  }
}
