import { spawn } from 'child_process';
import { PYTHON_BIN, PYTHON_GENERATE_SCRIPT, PYTHON_GENERATE_TIMEOUT_MS } from '../constants.js';

/**
 * Call ppt-templates/generate.py as a subprocess.
 * Passes the payload as JSON on stdin, reads binary .pptx from stdout.
 * @param {object} payload  - { templateId, slides[] }
 * @returns {Promise<Buffer>} raw .pptx bytes
 */
export function generatePptxFromTemplate(payload) {
  return new Promise((resolve, reject) => {
    const input = JSON.stringify(payload);

    const child = spawn(PYTHON_BIN, [PYTHON_GENERATE_SCRIPT]);

    const timeoutHandle = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Python subprocess timed out after ${PYTHON_GENERATE_TIMEOUT_MS / 1000}s`));
    }, PYTHON_GENERATE_TIMEOUT_MS);

    const chunks = [];
    let stderr = '';

    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

    child.on('close', (code) => {
      clearTimeout(timeoutHandle);
      if (stderr) console.log('[Python]', stderr.trim());
      if (code !== 0) {
        return reject(new Error(`Python subprocess failed (exit ${code}): ${stderr}`));
      }
      resolve(Buffer.concat(chunks));
    });

    child.on('error', (err) => {
      clearTimeout(timeoutHandle);
      reject(new Error(`Python subprocess error: ${err.message}`));
    });

    child.stdin.on('error', () => {}); // prevent EPIPE crash
    child.stdin.write(input);
    child.stdin.end();
  });
}
