import {createWorker, PSM} from 'tesseract.js';
import {OcrDiagnostics, OcrExtractionResult} from '../types/expense';
import {parseBrazilianReceipt} from '../utils/receiptParser';

export interface OcrProgressUpdate {
  progress: number; // 0 to 100
  statusLabel: string;
}

export interface OcrRunResult {
  extracted: OcrExtractionResult;
  diagnostics: OcrDiagnostics;
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function computeTargetDimensions(
  origWidth: number,
  origHeight: number,
  minPreferredWidth: number,
  maxPreferredWidth: number,
): {width: number; height: number} {
  let width = origWidth;
  let height = origHeight;

  if (width < minPreferredWidth) {
    const target = Math.min(minPreferredWidth + 300, width * 2);
    height = Math.round((height * target) / width);
    width = target;
  } else if (width > maxPreferredWidth) {
    height = Math.round((height * maxPreferredWidth) / width);
    width = maxPreferredWidth;
  }
  return {width, height};
}

/**
 * Estratégia 1: Escala de cinza + esticamento adaptativo de contraste (2%-98%) + nitidez suave.
 * Ideal para cupons térmicos nítidos e fotos bem iluminadas.
 */
function buildContrastSharpenedCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  const {width, height} = computeTargetDimensions(img.width, img.height, 1200, 1850);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const pixelCount = width * height;
  const gray = new Uint8Array(pixelCount);
  const histogram = new Uint32Array(256);

  for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    gray[p] = lum;
    histogram[lum]++;
  }

  const lowTarget = Math.floor(pixelCount * 0.02);
  const highTarget = Math.floor(pixelCount * 0.98);
  let cumulative = 0;
  let minLum = 0;
  let maxLum = 255;

  for (let v = 0; v < 256; v++) {
    cumulative += histogram[v];
    if (cumulative >= lowTarget) {
      minLum = v;
      break;
    }
  }

  cumulative = 0;
  for (let v = 255; v >= 0; v--) {
    cumulative += histogram[v];
    if (cumulative >= pixelCount - highTarget) {
      maxLum = v;
      break;
    }
  }

  const range = Math.max(20, maxLum - minLum);
  const stretched = new Uint8Array(pixelCount);

  for (let p = 0; p < pixelCount; p++) {
    const s = ((gray[p] - minLum) * 255) / range;
    const boosted = 128 + (s - 128) * 1.18;
    stretched[p] = Math.max(0, Math.min(255, Math.round(boosted)));
  }

  // Filtro de nitidez leve (sharpen) para destacar bordas de dígitos pequenos
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      let val = stretched[p];
      if (x > 0 && x < width - 1 && y > 0 && y < height - 1) {
        const neighbors =
          stretched[p - 1] + stretched[p + 1] + stretched[p - width] + stretched[p + width];
        val = Math.max(0, Math.min(255, Math.round(stretched[p] * 1.6 - neighbors * 0.15)));
      }
      const i = p * 4;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Estratégia 2: Binarização adaptativa local (integral image) em alta resolução.
 * Remove sombras, reflexos de flash e fundo colorido de notas fiscais amassadas.
 */
function buildAdaptiveBinarizedCanvas(img: HTMLImageElement): HTMLCanvasElement | null {
  const {width, height} = computeTargetDimensions(img.width, img.height, 1450, 2100);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const pixelCount = width * height;
  const gray = new Uint8Array(pixelCount);

  for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
    gray[p] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }

  // Tabela de soma integral para média local rápida O(W*H)
  const integral = new Float64Array((width + 1) * (height + 1));
  const stride = width + 1;

  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    const grayOffset = (y - 1) * width;
    const intRow = y * stride;
    const prevRow = (y - 1) * stride;
    for (let x = 1; x <= width; x++) {
      rowSum += gray[grayOffset + x - 1];
      integral[intRow + x] = integral[prevRow + x] + rowSum;
    }
  }

  const radius = Math.max(12, Math.round(width / 48));
  const thresholdFactor = 0.88; // Pixel é texto se estiver 12% mais escuro que a vizinhança local

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);

      const area = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * stride + (x2 + 1)] -
        integral[y1 * stride + (x2 + 1)] -
        integral[(y2 + 1) * stride + x1] +
        integral[y1 * stride + x1];

      const localMean = sum / area;
      const p = y * width + x;
      const bin = gray[p] < localMean * thresholdFactor ? 0 : 255;

      const i = p * 4;
      data[i] = bin;
      data[i + 1] = bin;
      data[i + 2] = bin;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function isFirstPassSatisfactory(res: OcrExtractionResult): boolean {
  const hasAmount = res.amount !== null;
  const hasDate = res.date !== null;
  const hasMerchant = res.merchant.length >= 3;
  const hasEnoughText = res.rawText.trim().length >= 40;

  return hasAmount && hasDate && hasMerchant && hasEnoughText;
}

function mergeIndependentResults(
  primary: OcrExtractionResult,
  secondary: OcrExtractionResult,
): OcrExtractionResult {
  const combinedRaw = [primary.rawText, secondary.rawText].filter(Boolean).join('\n---\n');
  // Também avalia categoria sobre o texto combinado caso um passe tenha lido o estabelecimento e outro os itens
  const fallbackCombinedParsed = parseBrazilianReceipt(`${primary.rawText}\n${secondary.rawText}`);

  return {
    amount: primary.amount ?? secondary.amount,
    date: primary.date ?? secondary.date,
    merchant: primary.merchant || secondary.merchant,
    description: primary.description || secondary.description,
    category: primary.category || secondary.category || fallbackCombinedParsed.category,
    rawText: primary.rawText.length >= secondary.rawText.length ? primary.rawText : combinedRaw,
    normalizedText:
      primary.normalizedText.length >= secondary.normalizedText.length
        ? primary.normalizedText
        : secondary.normalizedText,
  };
}

function translateTesseractStatus(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('loading tesseract')) return 'Carregando leitor de texto...';
  if (s.includes('initializing')) return 'Preparando leitor em português...';
  if (s.includes('loading language')) return 'Carregando dicionário em português...';
  if (s.includes('recognizing')) return 'Lendo informações do comprovante...';
  return 'Processando comprovante...';
}

export async function runReceiptOcr(
  imageBlob: Blob,
  onProgress?: (update: OcrProgressUpdate) => void,
  signal?: {cancelled: boolean},
): Promise<OcrRunResult> {
  onProgress?.({progress: 6, statusLabel: 'Preparando imagem do comprovante...'});

  const img = await loadImageFromBlob(imageBlob);
  if (signal?.cancelled || !img) {
    const empty: OcrExtractionResult = {
      amount: null,
      date: null,
      merchant: '',
      description: '',
      category: '',
      rawText: '',
      normalizedText: '',
    };
    return {
      extracted: empty,
      diagnostics: {
        rawText: '',
        normalizedText: '',
        strategyUsed: 'Cancelado ou imagem inválida',
        attemptsCount: 0,
        extracted: {amount: null, date: null, merchant: '', description: '', category: ''},
      },
    };
  }

  const pass1Input = buildContrastSharpenedCanvas(img) ?? imageBlob;
  let activePass = 1;
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;

  try {
    worker = await createWorker('por', 1, {
      logger: (m) => {
        if (signal?.cancelled) return;
        const pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : 0;
        let mapped = 15;
        if (activePass === 1) {
          mapped =
            m.status === 'recognizing text'
              ? 25 + Math.round(pct * 0.45)
              : Math.min(25, Math.max(10, Math.round(pct * 0.25)));
        } else {
          mapped = 70 + Math.round(pct * 0.28);
        }
        onProgress?.({
          progress: mapped,
          statusLabel:
            activePass === 2
              ? 'Refinando leitura para melhorar identificação...'
              : translateTesseractStatus(m.status ?? ''),
        });
      },
    });

    if (signal?.cancelled) {
      const empty: OcrExtractionResult = {
        amount: null,
        date: null,
        merchant: '',
        description: '',
        category: '',
        rawText: '',
        normalizedText: '',
      };
      return {
        extracted: empty,
        diagnostics: {
          rawText: '',
          normalizedText: '',
          strategyUsed: 'Cancelado pelo usuário',
          attemptsCount: 0,
          extracted: {amount: null, date: null, merchant: '', description: '', category: ''},
        },
      };
    }

    // Passagem 1: Bloco único com contraste adaptativo e nitidez
    try {
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1',
      });
    } catch {
      // Ignora caso algum parâmetro não seja suportado
    }

    const pass1Result = await worker.recognize(pass1Input);
    const pass1RawText = pass1Result?.data?.text ?? '';
    const pass1Parsed = parseBrazilianReceipt(pass1RawText);

    if (signal?.cancelled) {
      return {
        extracted: pass1Parsed,
        diagnostics: {
          rawText: pass1Parsed.rawText,
          normalizedText: pass1Parsed.normalizedText,
          strategyUsed: 'Passagem 1 (interrompida)',
          attemptsCount: 1,
          extracted: {
            amount: pass1Parsed.amount,
            date: pass1Parsed.date,
            merchant: pass1Parsed.merchant,
            description: pass1Parsed.description,
            category: pass1Parsed.category,
          },
        },
      };
    }

    // Se a primeira passagem já identificou valor, data e estabelecimento, não faz leitura extra
    if (isFirstPassSatisfactory(pass1Parsed)) {
      onProgress?.({progress: 100, statusLabel: 'Leitura concluída'});
      return {
        extracted: pass1Parsed,
        diagnostics: {
          rawText: pass1Parsed.rawText,
          normalizedText: pass1Parsed.normalizedText,
          strategyUsed: 'Passagem 1 (Contraste adaptativo + Nitidez · Bloco único)',
          attemptsCount: 1,
          extracted: {
            amount: pass1Parsed.amount,
            date: pass1Parsed.date,
            merchant: pass1Parsed.merchant,
            description: pass1Parsed.description,
            category: pass1Parsed.category,
          },
        },
      };
    }

    // Passagem 2: Binarização adaptativa local + segmentação automática (PSM.AUTO)
    activePass = 2;
    onProgress?.({
      progress: 72,
      statusLabel: 'Tentando nova leitura com alto contraste local...',
    });

    const pass2Input = buildAdaptiveBinarizedCanvas(img) ?? imageBlob;
    try {
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
      });
    } catch {
      // Ignora
    }

    const pass2Result = await worker.recognize(pass2Input);
    const pass2RawText = pass2Result?.data?.text ?? '';
    const pass2Parsed = parseBrazilianReceipt(pass2RawText);
    const merged = mergeIndependentResults(pass1Parsed, pass2Parsed);

    onProgress?.({progress: 100, statusLabel: 'Leitura concluída'});

    return {
      extracted: merged,
      diagnostics: {
        rawText: `[Passagem 1]\n${pass1Parsed.rawText || '(vazio)'}\n\n[Passagem 2]\n${pass2Parsed.rawText || '(vazio)'}`,
        normalizedText: merged.normalizedText,
        strategyUsed:
          '2 passagens (Contraste+Nitidez em bloco único + Binarização local em modo automático)',
        attemptsCount: 2,
        extracted: {
          amount: merged.amount,
          date: merged.date,
          merchant: merged.merchant,
          description: merged.description,
          category: merged.category,
        },
      },
    };
  } catch (err) {
    console.warn('Erro no OCR local:', err);
    const empty: OcrExtractionResult = {
      amount: null,
      date: null,
      merchant: '',
      description: '',
      category: '',
      rawText: '',
      normalizedText: '',
    };
    return {
      extracted: empty,
      diagnostics: {
        rawText: '',
        normalizedText: '',
        strategyUsed: 'Falha na leitura OCR (preenchimento manual)',
        attemptsCount: activePass,
        extracted: {amount: null, date: null, merchant: '', description: '', category: ''},
      },
    };
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // Ignore termination cleanup errors
      }
    }
  }
}
