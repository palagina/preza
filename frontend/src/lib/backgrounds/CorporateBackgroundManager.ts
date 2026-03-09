/**
 * Manages background image rotation for the Corporate theme
 * Uses Fisher-Yates shuffle to ensure all backgrounds are used before repeating
 */
export class CorporateBackgroundManager {
  private basicBackgrounds: string[] = [];
  private basicIndex = 0;
  private imageTextBackgrounds: string[] = [];
  private imageTextIndex = 0;
  private twoColumnBackgrounds: string[] = [];
  private twoColumnIndex = 0;

  constructor() {
    this.initialize();
  }

  /**
   * Initialize and shuffle background pools
   */
  private initialize(): void {
    // Initialize basic_* backgrounds (1-3) for bullet_points and text slides
    this.basicBackgrounds = [
      '/themes/corporate/basic_1.png',
      '/themes/corporate/basic_2.png',
      '/themes/corporate/basic_3.png'
    ];
    this.shuffleArray(this.basicBackgrounds);
    this.basicIndex = 0;

    // Initialize image_text_* backgrounds (1-3) for image_text slides
    this.imageTextBackgrounds = [
      '/themes/corporate/image_text_1.png',
      '/themes/corporate/image_text_2.png',
      '/themes/corporate/image_text_3.png'
    ];
    this.shuffleArray(this.imageTextBackgrounds);
    this.imageTextIndex = 0;

    // Initialize two_column_* backgrounds (1-2) for two_column slides
    this.twoColumnBackgrounds = [
      '/themes/corporate/two_column_1.png',
      '/themes/corporate/two_column_2.png'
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
   * Get next basic_* background (for bullet_points, two_column, etc.)
   * Reshuffles pool when all backgrounds have been used
   */
  getNextBasicBackground(): string {
    const background = this.basicBackgrounds[this.basicIndex];
    this.basicIndex++;
    
    // Reset and reshuffle when we've used all backgrounds
    if (this.basicIndex >= this.basicBackgrounds.length) {
      this.basicBackgrounds = [
        '/themes/corporate/basic_1.png',
        '/themes/corporate/basic_2.png',
        '/themes/corporate/basic_3.png'
      ];
      this.shuffleArray(this.basicBackgrounds);
      this.basicIndex = 0;
    }
    
    return background;
  }

  /**
   * Get next image_text_* background (for image_text slides)
   * Reshuffles pool when all backgrounds have been used
   */
  getNextImageTextBackground(): string {
    const background = this.imageTextBackgrounds[this.imageTextIndex];
    this.imageTextIndex++;
    
    // Reset and reshuffle when we've used all backgrounds
    if (this.imageTextIndex >= this.imageTextBackgrounds.length) {
      this.imageTextBackgrounds = [
        '/themes/corporate/image_text_1.png',
        '/themes/corporate/image_text_2.png',
        '/themes/corporate/image_text_3.png'
      ];
      this.shuffleArray(this.imageTextBackgrounds);
      this.imageTextIndex = 0;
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
        '/themes/corporate/two_column_1.png',
        '/themes/corporate/two_column_2.png'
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
