/**
 * Background manager for Coffee Break theme
 * Rotates through available backgrounds for visual variety
 */
export class CoffeeBreakBackgroundManager {
  private basicBackgrounds: string[];
  private basicIndex: number;

  constructor() {
    // Basic backgrounds for bullet_points, conclusion, bullet_points_half
    this.basicBackgrounds = [
      '/themes/coffee_break/basic_1.png',
      '/themes/coffee_break/basic_2.png',
      '/themes/coffee_break/basic_3.png'
    ];
    
    // Shuffle on init for randomness
    this.basicBackgrounds = this.shuffle([...this.basicBackgrounds]);
    
    this.basicIndex = 0;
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

  // Reset for new presentation
  reset(): void {
    this.basicBackgrounds = this.shuffle([...this.basicBackgrounds]);
    this.basicIndex = 0;
  }
}
