// ─── Input validation ─────────────────────────────────────────────────────────

export function validateInstallationId(id) {
  if (!id || typeof id !== 'string') return false;
  const validPattern = /^[a-zA-Z0-9:_-]+$/;
  if (!validPattern.test(id)) {
    console.warn(`[Validation] Invalid ID format (pattern): "${id}"`);
    return false;
  }
  if (id.includes('$') || id.includes('.')) return false;
  if (id.length < 5 || id.length > 200) {
    console.warn(`[Validation] Invalid ID format (length): "${id}"`);
    return false;
  }
  return true;
}

export function validateText(text) {
  if (!text || typeof text !== 'string') {
    return { valid: false, error: 'Text is required and must be a string' };
  }
  if (text.length < 10) {
    return { valid: false, error: 'Text too short (minimum 10 characters)' };
  }
  if (text.length > 50000) {
    return { valid: false, error: 'Text too long (maximum 50,000 characters)' };
  }
  if (text.includes('<script>') || text.includes('javascript:')) {
    return { valid: false, error: 'Text contains unsafe content' };
  }
  return { valid: true };
}

export function validateImages(images) {
  if (!images) return { valid: true };
  if (!Array.isArray(images)) {
    return { valid: false, error: 'Images must be an array' };
  }
  if (images.length > 50) {
    return { valid: false, error: 'Too many images (maximum 50)' };
  }
  for (const img of images) {
    if (typeof img !== 'string') {
      return { valid: false, error: 'Each image must be a string' };
    }
    if (!img.startsWith('data:image/')) {
      return { valid: false, error: 'Invalid image format' };
    }
    if (img.length > 15000000) {
      return { valid: false, error: 'Image too large (maximum ~10MB per image)' };
    }
  }
  return { valid: true };
}

export function isDocumentFileName(fileName) {
  return typeof fileName === 'string' && /\.(docx?|pdf|txt)$/i.test(fileName);
}

// ─── Sanitization ─────────────────────────────────────────────────────────────

export function getPresentationRequirements(text, isDocument = false) {
  if (typeof text !== 'string') return { exactOutline: false, outlineSlideCount: null, requestedSlideCount: null };

  let instructions = text;
  let labeledOutlineText = text;
  if (isDocument) {
    const marker = text.match(/(?:^|\n)\s*USER INSTRUCTIONS:\s*/i);
    instructions = marker ? text.slice(marker.index + marker[0].length) : '';
    labeledOutlineText = text;
  }

  const lines = labeledOutlineText.split(/\r?\n/);
  const slideLabel = /^\s*(?:#{1,6}\s*)?(?:[-*+]\s*)?(?:\*{1,2})?(?:slide|слайд|folie|diapositiva|diapositive|dia|スライド|幻灯片)\s*[#№]?\s*(\d+)(?:\*{1,2})?\s*(?:[:.)\-–—]|$)/iu;
  const labeledNumbers = lines.map(line => line.match(slideLabel)).filter(Boolean).map(match => Number(match[1]));
  let outlineSlideCount = null;

  if (labeledNumbers.length >= 2 && labeledNumbers.every((number, index) => number === index + 1)) {
    outlineSlideCount = labeledNumbers.length;
  } else {
    const numberedItem = /^\s*(?:[-*+]\s*)?(\d{1,2})[.)]\s+\S/u;
    const instructionLines = instructions.split(/\r?\n/);
    const numberedLines = instructionLines.map(line => line.match(numberedItem)).filter(Boolean).map(match => Number(match[1]));
    if (numberedLines.length >= 2 && numberedLines.every((number, index) => number === index + 1)) {
      outlineSlideCount = numberedLines.length;
    }
  }

  const countInstruction = /\b(?:(?:exactly|make|create|generate|prepare|produce|build|need|want|in)\b[^\n.]{0,60}?\b(\d{1,2})\s+slides?\b|(\d{1,2})-slide\b)/i.exec(instructions);
  const requestedSlideCount = countInstruction ? Number(countInstruction[1] || countInstruction[2]) : null;

  return {
    exactOutline: outlineSlideCount !== null,
    outlineSlideCount,
    requestedSlideCount: outlineSlideCount ?? requestedSlideCount,
  };
}

export function sanitizeString(str, maxLength = 1000) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/[<>"'`]/g, '')
    .replace(/\$|\.|\{|\}/g, '')
    .substring(0, maxLength)
    .trim();
}

export function sanitizeErrorMessage(err) {
  if (process.env.NODE_ENV === 'production') {
    return 'An internal error occurred. Please try again later.';
  }
  return err.message || 'Unknown error';
}

// ─── JSON repair ──────────────────────────────────────────────────────────────

export function attemptJSONRepair(jsonString) {
  try {
    const start = jsonString.indexOf('{');
    if (start === -1) {
      throw new Error('No valid JSON object found');
    }

    // Stop at the end of the first complete object so trailing text or a second object is ignored.
    let depth = 0;
    let inStr = false;
    let esc = false;
    let end = jsonString.length;
    for (let i = start; i < jsonString.length; i++) {
      const c = jsonString[i];
      if (esc) { esc = false; continue; }
      if (c === '\\') { esc = true; continue; }
      if (c === '"') { inStr = !inStr; continue; }
      if (inStr) continue;
      if (c === '{') depth++;
      else if (c === '}' && --depth === 0) { end = i + 1; break; }
    }
    jsonString = jsonString.substring(start, end);

    let repaired = '';
    let inString = false;
    let escapeNext = false;

    for (let i = 0; i < jsonString.length; i++) {
      const char = jsonString[i];
      const prevChar = i > 0 ? jsonString[i - 1] : '';

      if (escapeNext) {
        repaired += char;
        escapeNext = false;
        continue;
      }
      if (char === '\\') {
        repaired += char;
        escapeNext = true;
        continue;
      }
      if (char === '"' && prevChar !== '\\') {
        inString = !inString;
        repaired += char;
        continue;
      }
      if (inString) {
        if (char === '\n') repaired += '\\n';
        else if (char === '\r') repaired += '\\r';
        else if (char === '\t') repaired += '\\t';
        else repaired += char;
      } else {
        repaired += char;
      }
    }

    jsonString = repaired;

    if (inString) {
      console.log('[JSON Repair] Detected unterminated string, closing it');
      jsonString += '"';
    }

    jsonString = jsonString.replace(/,(\s*[}\]])/g, '$1');

    // Close unclosed containers innermost-first so nesting order stays valid.
    const open = [];
    let inStr2 = false;
    let esc2 = false;
    for (const c of jsonString) {
      if (esc2) { esc2 = false; continue; }
      if (c === '\\') { esc2 = true; continue; }
      if (c === '"') { inStr2 = !inStr2; continue; }
      if (inStr2) continue;
      if (c === '{') open.push('}');
      else if (c === '[') open.push(']');
      else if (c === '}' || c === ']') open.pop();
    }
    if (open.length > 0) {
      console.log(`[JSON Repair] Adding ${open.length} closing brackets/braces`);
      jsonString += open.reverse().join('');
    }

    jsonString = jsonString.replace(/,(\s*[}\]])/g, '$1');

    return jsonString;
  } catch (error) {
    console.error('[JSON Repair] Failed to repair JSON:', error.message);
    return jsonString;
  }
}

// ─── Filename helpers ─────────────────────────────────────────────────────────

export function makeSafeDownloadBasenames(title) {
  const raw = typeof title === 'string' ? title : '';

  const cleaned = raw
    .replace(/[\x00-\x1F\x7F]/g, '')
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.\s]+$/g, '');

  const utf8BaseName = (cleaned || 'presentation').slice(0, 120);

  const asciiBaseName = utf8BaseName
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'presentation';

  return {
    asciiBaseName,
    utf8BaseNameEncoded: encodeRFC5987ValueChars(utf8BaseName),
  };
}

export function encodeRFC5987ValueChars(str) {
  return encodeURIComponent(str)
    .replace(/['()]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())
    .replace(/\*/g, '%2A');
}
