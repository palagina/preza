/**
 * Background manager for Notes theme
 * Rotates through available backgrounds for visual variety
 */
export class NotesBackgroundManager {
  private basicBackgrounds: string[];
  private basicIndex: number;
  private imageTextBackgrounds: string[];
  private imageTextIndex: number;

  constructor() {
    // Basic backgrounds (light and dark alternating for variety)
    this.basicBackgrounds = [
      '/themes/notes/basic.png',
      '/themes/notes/basic_dark.png'
    ];
    
    // Image-text backgrounds (light and dark)
    this.imageTextBackgrounds = [
      '/themes/notes/image_text.png',
      '/themes/notes/image_text_dark.png'
    ];
    
    // Shuffle on init for randomness
    this.basicBackgrounds = this.shuffle([...this.basicBackgrounds]);
    this.imageTextBackgrounds = this.shuffle([...this.imageTextBackgrounds]);
    
    this.basicIndex = 0;
    this.imageTextIndex = 0;
  }

  // Fisher-Yates shuffle algorithm
  private shuffle(array: string[]): string[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  getNextBasicBackground(): string {
    const background = this.basicBackgrounds[this.basicIndex];
    this.basicIndex = (this.basicIndex + 1) % this.basicBackgrounds.length;
    return background;
  }

  getNextImageTextBackground(): string {
    const background = this.imageTextBackgrounds[this.imageTextIndex];
    this.imageTextIndex = (this.imageTextIndex + 1) % this.imageTextBackgrounds.length;
    return background;
  }

  // Reset for new presentation
  reset(): void {
    this.basicBackgrounds = this.shuffle([...this.basicBackgrounds]);
    this.imageTextBackgrounds = this.shuffle([...this.imageTextBackgrounds]);
    this.basicIndex = 0;
    this.imageTextIndex = 0;
  }
}
