import { Directive, computed, inject, input } from '@angular/core';
import { ColorScheme } from '@ng-native/device';
import { backgroundPalettes, BackgroundPreference } from '../../services/BackgroundService';

function mix(base: string, tint: string, amount: number): string {
  return '#' + [1, 3, 5].map(offset => {
    const read = (hex: string) => Number.parseInt(hex.slice(offset, offset + 2), 16);
    return Math.round(read(base) * (1 - amount) + read(tint) * amount).toString(16).padStart(2, '0');
  }).join('');
}

@Directive({
  selector: '[appTheme]',
  host: {
    '[style.--dash-primary]': 'theme()?.primary',
    '[style.--dash-deep]': 'theme()?.deep',
    '[style.--dash-ink]': 'theme()?.ink',
    '[style.--dash-soft]': 'theme()?.soft',
    '[style.--dash-surface]': 'theme()?.surface',
    '[style.--dash-outline]': 'theme()?.outline',
  },
})
export class AppearanceTheme {
  readonly appTheme = input.required<BackgroundPreference['palette'] | null>();
  private readonly scheme = inject(ColorScheme);
  protected readonly theme = computed(() => {
    const palette = backgroundPalettes.find(option => option.id === this.appTheme());
    if (!palette) return null;
    const dark = this.scheme.current() === 'dark';
    const [base, soft] = dark ? palette.dark : palette.light;
    const primary = mix('#101018', palette.swatch, 0.58);
    const deep = mix('#101018', palette.swatch, 0.34);
    return {
      primary,
      deep,
      ink: dark ? mix('#ffffff', palette.swatch, 0.5) : mix('#101018', palette.swatch, 0.49),
      soft,
      surface: dark ? mix(base, soft, 0.62) : mix('#ffffff', base, 0.45),
      outline: mix(soft, palette.swatch, 0.36),
    };
  });
}
