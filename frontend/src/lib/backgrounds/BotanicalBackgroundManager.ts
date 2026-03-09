/**
 * Manages background image rotation for the Botanical theme
 * Uses Fisher-Yates shuffle to ensure all backgrounds are used before repeating
 */
export class BotanicalBackgroundManager {
  private basicBackgrounds: string[] = [];
  private basicIndex = 0;
  private halfBackgrounds: string[] = [];
  private halfIndex = 0;
  private twoColumnBackgrounds: string[] = [];
  private twoColumnIndex = 0;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize and shuffle both background pools
   */
  private initialize(): void {
    // Initialize basic_* backgrounds (1-4) for bullet_points slides
    this.basicBackgrounds = [
      '/themes/botanical/basic_1.png',
      '/themes/botanical/basic_2.png',
      '/themes/botanical/basic_3.png'
    ];
    this.shuffleArray(this.basicBackgrounds);
    this.basicIndex = 0;

    // Initialize half_* backgrounds (1-3) for quote/image_text slides
    this.halfBackgrounds = [
      '/themes/botanical/half_1.png',
      '/themes/botanical/half_2.png',
      '/themes/botanical/half_3.png'
    ];
    this.shuffleArray(this.halfBackgrounds);
    this.halfIndex = 0;

    // Initialize two_column_* backgrounds (1-2) for two_column slides
    this.twoColumnBackgrounds = [
      '/themes/botanical/two_column_2.png',
      '/themes/botanical/two_column_1.png'
    ];
    this.shuffleArray(this.twoColumnBackgrounds);
    this.twoColumnIndex = 0;
  }

  /**
   * Fisher-Yates shuffle algorithm
   */
  private shuffleArray(array: string[]): void {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  /**
   * Get next basic_* background (for bullet_points slides)
   * Reshuffles pool when all backgrounds have been used
   */
  getNextBasicBackground(): string {
    const background = this.basicBackgrounds[this.basicIndex];
    this.basicIndex++;
    
    // Reset and reshuffle when we've used all backgrounds
    if (this.basicIndex >= this.basicBackgrounds.length) {
      this.basicBackgrounds = [
        '/themes/botanical/basic_1.png',
        '/themes/botanical/basic_2.png',
        '/themes/botanical/basic_3.png'
      ];
      this.shuffleArray(this.basicBackgrounds);
      this.basicIndex = 0;
    }
    
    return background;
  }

  /**
   * Get next half_* background (for quote/bullet_points_half slides)
   * Reshuffles pool when all backgrounds have been used
   */
  getNextHalfBackground(): string {
    const background = this.halfBackgrounds[this.halfIndex];
    this.halfIndex++;
    
    // Reset and reshuffle when we've used all backgrounds
    if (this.halfIndex >= this.halfBackgrounds.length) {
      this.halfBackgrounds = [
        '/themes/botanical/half_1.png',
        '/themes/botanical/half_2.png',
        '/themes/botanical/half_3.png'
      ];
      this.shuffleArray(this.halfBackgrounds);
      this.halfIndex = 0;
    }
    
    return background;
  }

  /**
   * Get next two_column_* background (for two_column slides)
   * Reshuffles pool when all backgrounds have been used
   */
  getNextTwoColumnBackground(): string {
    const background = this.twoColumnBackgrounds[this.twoColumnIndex];
    this.twoColumnIndex++;
    
    // Reset and reshuffle when we've used all backgrounds
    if (this.twoColumnIndex >= this.twoColumnBackgrounds.length) {
      this.twoColumnBackgrounds = [
        '/themes/botanical/two_column_1.png',
        '/themes/botanical/two_column_2.png'
      ];
      this.shuffleArray(this.twoColumnBackgrounds);
      this.twoColumnIndex = 0;
    }
    
    return background;
  }

  /**
   * Reset all background pools (useful when starting a new presentation)
   */
  reset(): void {
    this.initialize();
  }
}
