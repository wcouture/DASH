import afterRain from '../../assets/sounds/after-rain.wav';
import bossaAntigua from '../../assets/sounds/bossa-antigua.mp3';
import dreamCulture from '../../assets/sounds/dream-culture.mp3';
import easyLemon from '../../assets/sounds/easy-lemon.mp3';
import gymnopedie from '../../assets/sounds/gymnopedie-no-1.mp3';
import jazzBrunch from '../../assets/sounds/jazz-brunch.mp3';
import morning from '../../assets/sounds/morning.mp3';
import waterLily from '../../assets/sounds/water-lily.mp3';

// IDs are stored in existing appearance preferences, independent of recording titles.
export const ambientTracks = [
  { id: 'off', label: 'Off', description: 'No background music', source: null },
  { id: 'cafe-keys', label: 'Jazz Brunch', description: 'Cafe jazz with electric piano and organ', source: jazzBrunch },
  { id: 'sunroom', label: 'Bossa Antigua', description: 'Guitar, bass and a relaxed bossa beat', source: bossaAntigua },
  { id: 'blue-hour', label: 'Dream Culture', description: 'Watery piano and soft percussion', source: dreamCulture },
  { id: 'fireflies', label: 'Easy Lemon', description: 'Bright marimba, guitar and celesta', source: easyLemon },
  { id: 'after-rain', label: 'After Rain', description: 'Quiet rain with sparse piano', source: afterRain },
  { id: 'moon-tide', label: 'Gymnopedie No. 1', description: 'A slow piano waltz by Erik Satie', source: gymnopedie },
  { id: 'forest-hush', label: 'Morning', description: 'Classical guitar, harp and flutes', source: morning },
  { id: 'soft-strings', label: 'Water Lily', description: 'Piano, cellos and basses', source: waterLily },
] as const;

export type AmbientTrack = typeof ambientTracks[number]['id'];
