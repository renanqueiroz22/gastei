import {ExpenseCategory, OcrExtractionResult} from '../types/expense';

function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Normaliza erros comuns de OCR em palavras-chave de cupons fiscais brasileiros.
 */
function normalizeKeywordText(text: string): string {
  return stripAccents(text)
    .replace(/\bt[0o]t[a4][li1]\b/g, 'total')
    .replace(/\bt[0o]t\.\b/g, 'total')
    .replace(/\bv[a4][li1][0o]r\b/g, 'valor')
    .replace(/\bv[l1]r\.?\b/g, 'valor')
    .replace(/\bsub[\s-]*t[0o]t[a4][li1]\b/g, 'subtotal')
    .replace(/\btr[0o]c[0o]\b/g, 'troco')
    .replace(/\bd[i1][mn]h+[e3][i1]r[0o]\b/g, 'dinheiro')
    .replace(/\bp[a4]g[0o]\b/g, 'pago')
    .replace(/\bp[a4]g[a4]r\b/g, 'pagar')
    .replace(/\breceb[i1]d[0o]\b/g, 'recebido')
    .replace(/\bem[i1]ss[a4][o0]\b/g, 'emissao')
    .replace(/\bvenc[i1]ment[0o]\b/g, 'vencimento');
}

/**
 * Limpa artefatos de OCR apenas em contextos numéricos/monetários e remove
 * parcelas, datas e horários que possam confundir a extração de valores.
 */
function cleanLineForMoneyExtraction(rawLine: string): string {
  let line = rawLine;

  // Remove datas (DD/MM/AAAA, DD/MM/AA, DD-MM-AAAA) e horários (HH:MM:SS, HH:MM)
  line = line.replace(/\b\d{1,2}\s*[/\-.]\s*\d{1,2}\s*[/\-.]\s*\d{2,4}\b/g, ' ');
  line = line.replace(/\b\d{2}:\d{2}(?::\d{2})?\b/g, ' ');

  // Remove expressões de parcelamento (ex: "3x de R$ 50,00", "10x 25,90", "parcela 1/3 40,00")
  line = line.replace(/\b\d{1,2}\s*x\s*(?:de\s*)?(?:r\s*[\$s]\s*)?[\d.,]+/gi, ' ');
  line = line.replace(
    /\bparcelas?\s*(?:\d+\s*\/\s*\d+\s*)?(?:de\s*)?(?:r\s*[\$s]\s*)?[\d.,]+/gi,
    ' ',
  );

  // Normaliza "R$", "R $", "RS" antes de números
  line = line.replace(/(?<![a-zA-ZÀ-ÿ])R\s*[\$S]\s*(?=[0-9OolI])/g, 'R$ ');

  // Remove espaços internos acidentais em separadores decimais e de milhar: "125 , 90" -> "125,90"
  line = line.replace(/(\d)\s*([,.])\s*(\d{2})(?!\d)/g, '$1$2$3');
  line = line.replace(/(\d{1,3})\s*\.\s*(\d{3}[,.]\d{2})(?!\d)/g, '$1.$2');
  // Apenas quando precedido por R$, une separador de milhar apagado por OCR: "R$ 1 250,00" -> "R$ 1.250,00"
  line = line.replace(/(R\$\s*)(\d{1,3})\s+(\d{3}[,.]\d{2})(?!\d)/g, '$1$2.$3');

  // Corrige confusões pontuais O->0 e l/I->1 somente em tokens com estrutura monetária clara
  line = line.replace(
    /(?<![\d/\-])([0-9OolI]{1,3}(?:[.,][0-9OolI]{3})*|[0-9OolI]+)([,.])([0-9OolI]{2})(?![0-9OolI/\-])/g,
    (full, intPart: string, sep: string, decPart: string) => {
      const digitCount = (full.match(/\d/g) ?? []).length;
      if (digitCount < 2) return full;
      const fix = (s: string) => s.replace(/[Oo]/g, '0').replace(/[lI]/g, '1');
      return `${fix(intPart)}${sep}${fix(decPart)}`;
    },
  );

  return line;
}

/**
 * Converte um token monetário estrito (com exatamente 2 casas decimais) em número.
 * Nunca converte inteiros ou códigos (ex: "1.250", "12,500", "1250") em valor monetário.
 */
export function parseStrictMonetaryToken(token: string): number | null {
  const cleaned = token.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return null;

  const brOrDotMatch = cleaned.match(/^(\d{1,3}(?:\.\d{3})*|\d+)[,.](\d{2})$/);
  const commaThousandsMatch = cleaned.match(/^(\d{1,3}(?:,\d{3})*)\.(\d{2})$/);

  let intPart = '';
  let decPart = '';

  if (brOrDotMatch) {
    intPart = brOrDotMatch[1].replace(/\./g, '');
    decPart = brOrDotMatch[2];
  } else if (commaThousandsMatch) {
    intPart = commaThousandsMatch[1].replace(/,/g, '');
    decPart = commaThousandsMatch[2];
  } else {
    return null;
  }

  const value = Number.parseFloat(`${intPart}.${decPart}`);
  if (!Number.isFinite(value) || value <= 0 || value > 999999.99) return null;
  return Math.round(value * 100) / 100;
}

const MONEY_TOKEN_REGEX =
  /(?:r\$\s*)?(?<![\d.,/\-])(\d{1,3}(?:[.,]\d{3})*[,.]\d{2}|\d+[,.]\d{2})(?![\d.,/\-])/gi;

const HARD_EXCLUDE_LINE =
  /\btroco\b|\bdinheiro\b|valor\s+recebido|\brecebido\b|\bespecie\b|valor\s+entregue|pago\s+em\s+dinheiro|\bcnpj\b|\bcpf\b|\bcep\b|chave\s+de\s+acesso|protocolo|\bcoo\b|\bccf\b|\becf\b|\bncm\b|\bcfop\b|telefone|\btel[:\s]|\bfone[:\s]|whatsapp|tributos|aprox|ibpt|lei\s*12\.?741|\bicms\b|\biss\b|\bdesconto\b|voce\s+economizou|\beconomia\b|\bparcela|\bprestacao\b|\bparcelado\b/i;

const QUANTITY_ONLY_TOTAL =
  /(?:qtd\.?|qtde\.?|quantidade)\s*(?:total|de\s+itens)|total\s+de\s+itens\b/i;

interface ReceiptMathContext {
  subtotal: number | null;
  discount: number | null;
  fee: number | null;
  cashTendered: number | null;
  troco: number | null;
}

function extractLabeledMonetaryValue(lines: string[], pattern: RegExp): number | null {
  for (const rawLine of lines) {
    const cleaned = cleanLineForMoneyExtraction(rawLine);
    const norm = normalizeKeywordText(cleaned);
    if (!pattern.test(norm)) continue;
    const matches = [...norm.matchAll(MONEY_TOKEN_REGEX)];
    for (let i = matches.length - 1; i >= 0; i--) {
      const val = parseStrictMonetaryToken(matches[i][1]);
      if (val !== null) return val;
    }
  }
  return null;
}

function buildMathContext(lines: string[]): ReceiptMathContext {
  return {
    subtotal: extractLabeledMonetaryValue(lines, /\bsubtotal\b/),
    discount: extractLabeledMonetaryValue(lines, /\bdesconto\b|\babatimento\b/),
    fee: extractLabeledMonetaryValue(
      lines,
      /\btaxa(?:\s+de\s+servico|\s+entrega)?\b|\bfrete\b|\bacrescimo\b/,
    ),
    cashTendered: extractLabeledMonetaryValue(
      lines,
      /\bdinheiro\b|valor\s+recebido|pago\s+em\s+dinheiro/,
    ),
    troco: extractLabeledMonetaryValue(lines, /\btroco\b/),
  };
}

function extractMoneyFromNormalizedLine(
  normCleanedLine: string,
  matchIndex: number,
): {value: number; hasRS: boolean} | null {
  const afterSlice = normCleanedLine.slice(Math.min(normCleanedLine.length, matchIndex));
  const afterMatches = [...afterSlice.matchAll(MONEY_TOKEN_REGEX)];

  if (afterMatches.length > 0) {
    for (const m of afterMatches) {
      const parsed = parseStrictMonetaryToken(m[1]);
      if (parsed !== null) {
        return {value: parsed, hasRS: /r\$/.test(m[0])};
      }
    }
  }

  if (!/\bsubtotal\b/i.test(normCleanedLine)) {
    const allMatches = [...normCleanedLine.matchAll(MONEY_TOKEN_REGEX)];
    for (let i = allMatches.length - 1; i >= 0; i--) {
      const parsed = parseStrictMonetaryToken(allMatches[i][1]);
      if (parsed !== null) {
        return {value: parsed, hasRS: /r\$/.test(allMatches[i][0])};
      }
    }
  }

  return null;
}

function approxEqual(a: number, b: number): boolean {
  return Math.abs(a - b) <= 0.05;
}

function extractTotalAmount(lines: string[]): number | null {
  const ctx = buildMathContext(lines);
  const trocoPresent = ctx.troco !== null && ctx.troco > 0;

  const totalExpressions: Array<{
    pattern: RegExp;
    weight: number;
    isValorPago?: boolean;
  }> = [
    {
      pattern: /\btotal\s+a\s+pagar\b|\bvalor\s+a\s+pagar\b|\btotal\s+liquido\b|\bvalor\s+liquido\b|\bliquido\s+a\s+pagar\b/i,
      weight: 135,
    },
    {
      pattern:
        /\btotal\s+geral\b|\btotal\s+da\s+compra\b|\btotal\s+do\s+pedido\b|\btotal\s+da\s+conta\b|\btotal\s+da\s+nota\b|\bvalor\s+total\b|\bvalor\s+da\s+compra\b|\btotal\s+com\s+desconto\b/i,
      weight: 122,
    },
    {pattern: /\btotal\s+r\s*[\$s]?/i, weight: 115},
    {
      pattern: /\btotal\s+dos?\s+produtos?\b|\btotal\s+dos?\s+itens?\b/i,
      weight: 95,
    },
    {pattern: /\btotal\b/i, weight: 90},
    {
      pattern: /\ba\s+pagar\b|\bvalor\s+cobrado\b|\bvalor\s+do\s+documento\b|\btotal\s+devido\b/i,
      weight: 82,
    },
    {pattern: /\bvalor\s+pago\b/i, weight: 65, isValorPago: true},
  ];

  interface TotalCandidate {
    amount: number;
    score: number;
    lineIndex: number;
  }

  const candidates: TotalCandidate[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const cleanedLine = cleanLineForMoneyExtraction(rawLine);
    const normLine = normalizeKeywordText(cleanedLine);

    if (HARD_EXCLUDE_LINE.test(normLine)) continue;
    if (QUANTITY_ONLY_TOTAL.test(normLine)) continue;

    const hasSubtotal = /\bsubtotal\b/i.test(normLine);

    let matchedRule: {
      weight: number;
      index: number;
      isValorPago?: boolean;
    } | null = null;

    for (const expr of totalExpressions) {
      if (hasSubtotal && expr.pattern.source === '\\btotal\\b') continue;
      const m = normLine.match(expr.pattern);
      if (m && m.index !== undefined) {
        if (!matchedRule || expr.weight > matchedRule.weight) {
          matchedRule = {
            weight: expr.weight,
            index: m.index,
            isValorPago: expr.isValorPago,
          };
        }
      }
    }

    if (!matchedRule) continue;

    if (matchedRule.isValorPago && trocoPresent) {
      continue;
    }

    const lowContextPenalty =
      /\bparcial\b|\banterior\b|\bsaldo\b|\blimite\b|\bpontos\b/i.test(normLine) ? -60 : 0;
    const bottomBonus = i >= Math.floor(lines.length * 0.45) ? 8 : 0;

    // 1) Tenta valor na própria linha
    const sameLineHit = extractMoneyFromNormalizedLine(normLine, matchedRule.index);
    if (sameLineHit !== null) {
      candidates.push({
        amount: sameLineHit.value,
        score:
          matchedRule.weight +
          25 +
          (sameLineHit.hasRS ? 8 : 0) +
          bottomBonus +
          lowContextPenalty +
          i * 0.05,
        lineIndex: i,
      });
      continue;
    }

    // 2) Se o número quebrou para as 1-2 linhas imediatas (ex: "TOTAL A PAGAR\nR$ 318,45")
    for (let offset = 1; offset <= 2; offset++) {
      const nextLine = lines[i + offset];
      if (!nextLine) break;

      const cleanedNext = cleanLineForMoneyExtraction(nextLine);
      const normNext = normalizeKeywordText(cleanedNext);

      if (offset === 1 && /^[:\-.\s]*$/.test(normNext)) {
        // Linha vazia ou apenas ":" — continua olhando a linha seguinte
        continue;
      }

      const nextIsOtherLabel =
        HARD_EXCLUDE_LINE.test(normNext) ||
        /\bsubtotal\b/i.test(normNext) ||
        QUANTITY_ONLY_TOTAL.test(normNext);

      if (nextIsOtherLabel) break;

      const nextMatches = [...normNext.matchAll(MONEY_TOKEN_REGEX)];
      if (nextMatches.length > 0) {
        for (let k = nextMatches.length - 1; k >= 0; k--) {
          const parsed = parseStrictMonetaryToken(nextMatches[k][1]);
          if (parsed !== null) {
            const hasRS = /r\$/.test(nextMatches[k][0]);
            candidates.push({
              amount: parsed,
              score:
                matchedRule.weight +
                (offset === 1 ? 10 : 2) +
                (hasRS ? 8 : 0) +
                bottomBonus +
                lowContextPenalty +
                i * 0.05,
              lineIndex: i,
            });
            break;
          }
        }
        break;
      }

      // Se a primeira linha seguinte já tinha texto não monetário, não avança para a linha +2
      break;
    }
  }

  if (candidates.length === 0) {
    return null;
  }

  // Bônus contextual matemático: se o candidato bate exatamente com
  // (subtotal - desconto + taxa) ou (dinheiro - troco), aumenta sua plausibilidade.
  for (const cand of candidates) {
    if (ctx.subtotal !== null) {
      const expected = ctx.subtotal - (ctx.discount ?? 0) + (ctx.fee ?? 0);
      if (expected > 0 && approxEqual(cand.amount, expected)) {
        cand.score += 22;
      }
    }
    if (ctx.cashTendered !== null && ctx.troco !== null) {
      const expectedFromCash = ctx.cashTendered - ctx.troco;
      if (expectedFromCash > 0 && approxEqual(cand.amount, expectedFromCash)) {
        cand.score += 25;
      }
      if (ctx.troco > 0 && approxEqual(cand.amount, ctx.cashTendered)) {
        cand.score -= 35;
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates[0].score < 70) {
    return null;
  }

  return candidates[0].amount;
}

const PT_MONTH_MAP: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
};

function buildValidISODate(day: number, month: number, yearRaw: number): string | null {
  let year = yearRaw;
  if (year < 100) {
    year += 2000;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (year < 2015 || year > 2035) return null;

  const testDate = new Date(year, month - 1, day);
  if (
    testDate.getFullYear() !== year ||
    testDate.getMonth() !== month - 1 ||
    testDate.getDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function extractDateISO(lines: string[]): string | null {
  const numericDateRegex =
    /\b(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})\b/g;
  const textMonthDateRegex =
    /\b(\d{1,2})\s*(?:de\s+|[/\-.]\s*)(jan(?:eiro)?|fev(?:ereiro)?|mar(?:co)?|abr(?:il)?|mai(?:o)?|jun(?:ho)?|jul(?:ho)?|ago(?:sto)?|set(?:embro)?|out(?:ubro)?|nov(?:embro)?|dez(?:embro)?)\s*(?:de\s+|[/\-.]\s*)(\d{2,4})\b/gi;

  const purchaseDateBoost =
    /\b(emissao|emitido|emitida|data\s+da\s+compra|data\s+da\s+venda|data\s+do\s+pedido|data\s+pagamento|realizado\s+em|transacao|autorizacao|dt\.?\s*emiss|data\/hora|compra|venda)\b/i;
  const genericDateLabel = /\b(data|dt)\b/i;
  const excludeOrDemoteDate =
    /\b(vencimento|vcto|venc\.?|valido\s+ate|validade|val\.?|fab\.?|fabricacao|nascimento|previsao|entrega|fechamento|abertura|fundacao)\b/i;
  const timeNearDateRegex = /\b\d{1,2}:\d{2}(?::\d{2})?\b/;

  const candidates: Array<{iso: string; score: number}> = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const norm = normalizeKeywordText(rawLine);

    let contextScore = 40;
    if (excludeOrDemoteDate.test(norm)) {
      contextScore -= 80;
    } else if (purchaseDateBoost.test(norm)) {
      contextScore += 65;
    } else if (genericDateLabel.test(norm)) {
      contextScore += 30;
    }

    if (timeNearDateRegex.test(rawLine)) {
      contextScore += 25;
    }

    // Datas com espaços ou O/l corrigidos apenas em contexto de data
    const dateSanitizedLine = rawLine.replace(
      /\b([0-3OolI]\d)\s*([/\-.])\s*([0-1OolI]\d)\s*([/\-.])\s*(\d{2,4})\b/g,
      (_m, d: string, s1: string, mo: string, s2: string, y: string) => {
        const fix = (v: string) => v.replace(/[Oo]/g, '0').replace(/[lI]/g, '1');
        return `${fix(d)}${s1}${fix(mo)}${s2}${y}`;
      },
    );

    for (const m of dateSanitizedLine.matchAll(numericDateRegex)) {
      const day = Number.parseInt(m[1], 10);
      const month = Number.parseInt(m[2], 10);
      const year = Number.parseInt(m[3], 10);
      const iso = buildValidISODate(day, month, year);
      if (!iso) continue;

      const yearFullBonus = m[3].length === 4 ? 5 : 0;
      candidates.push({iso, score: contextScore + yearFullBonus - i * 0.15});
    }

    const normNoAccent = stripAccents(rawLine);
    for (const m of normNoAccent.matchAll(textMonthDateRegex)) {
      const day = Number.parseInt(m[1], 10);
      const month = PT_MONTH_MAP[m[2].toLowerCase()];
      const year = Number.parseInt(m[3], 10);
      if (!month) continue;
      const iso = buildValidISODate(day, month, year);
      if (!iso) continue;

      candidates.push({iso, score: contextScore + 8 - i * 0.15});
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);

  // Se todas as datas encontradas tiverem score muito negativo (ex: só data de vencimento explícita
  // sem nenhuma data de compra/emissão), ainda devolvemos apenas se não for claramente descarte,
  // ou se houver empate entre compra e vencimento a de compra ganha por larga margem (+145 pts).
  return candidates[0].iso;
}

function extractMerchant(lines: string[]): string {
  const hardBoilerplate =
    /documento\s+auxiliar|danfe|nfc-?e|nf-?e\b|nota\s+fiscal|cupom\s+fiscal|extrato\s+(?:no|n[ºo]|sat)|sat\b|\bcnpj\b|\bcpf\b|inscricao|\bie[:\s]|\bim[:\s]|sefaz|secretaria|consumidor|obrigado|volte\s+sempre|via\s+do\s+cliente|via\s+estabelecimento|comprovante|recibo\s+de|autorizacao|protocolo|chave\s+de\s+acesso|http|www\.|telefone|\btel[:\s]|\bfone[:\s]|whatsapp|\bcep[:\s]|segunda\s+via/i;

  const addressOrPosBoilerplate =
    /^\s*(rua|r\.|av\.?|avenida|rodovia|rod\.|estrada|travessa|alameda|praca|pca|largo)\b|\b(?:bairro|centro|sala|conjunto|lote|quadra|km\s+\d+)\b|\b(?:caixa|pdv|operador|atendente|vendedor|pedido|comanda|mesa|senha|ordem)\s*[:#nº0-9]/i;

  const acquirerOrBankOnly =
    /^(?:cielo|rede|getnet|stone|pagseguro|pagbank|mercado\s*pago|sumup|safrapay|sipag|vero|bin|visa|mastercard|elo|amex|hipercard|alelo|sodexo|ticket|pix|nubank|inter|itau|bradesco|santander|banco\s+do\s+brasil|caixa\s+economica|sicoob|sicredi)(?:\s+(?:credito|debito|a\s+vista|parcelado|eletron|maestro|pay|pagamentos?))?$/i;

  const businessBoost =
    /\b(ltda|me|epp|eireli|s\/a|s\.a\.|comercio|supermercado|mercado|mercadinho|atacado|atacadao|padaria|panificadora|restaurante|lanchonete|pizzaria|churrascaria|posto|auto\s+posto|farmacia|drogaria|oficina|autopecas|distribuidora|loja|materiais)\b/i;

  const candidates: Array<{name: string; score: number}> = [];
  const scanLimit = Math.min(lines.length, 12);

  for (let i = 0; i < scanLimit; i++) {
    const cleaned = lines[i]
      .replace(/[|_~=*#]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length < 3 || cleaned.length > 65) continue;

    const lettersCount = (cleaned.match(/[a-zA-ZÀ-ÿ]/g) ?? []).length;
    const digitsCount = (cleaned.match(/\d/g) ?? []).length;
    if (lettersCount < 3 || lettersCount / cleaned.length < 0.45) continue;
    if (digitsCount > lettersCount) continue;

    const norm = stripAccents(cleaned);
    if (hardBoilerplate.test(norm)) continue;
    if (addressOrPosBoilerplate.test(norm)) continue;
    if (acquirerOrBankOnly.test(norm)) continue;
    // Ignora linhas típicas de cidade/UF ou endereço com número: "SAO PAULO - SP", "AV BRASIL, 120"
    if (/[-/]\s*(?:ac|al|ap|am|ba|ce|df|es|go|ma|mt|ms|mg|pa|pb|pr|pe|pi|rj|rn|rs|ro|rr|sc|sp|se|to)\b/i.test(norm)) {
      continue;
    }
    if (/,\s*\d{1,5}\b/.test(cleaned)) continue;

    let score = 100 - i * 8;
    if (businessBoost.test(norm)) score += 25;
    if (cleaned.length >= 6 && cleaned.length <= 42) score += 10;

    candidates.push({name: cleaned, score});
  }

  if (candidates.length === 0) return '';
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].name;
}

function suggestCategory(
  fullText: string,
  merchant: string,
  description: string,
): ExpenseCategory | '' {
  const combined = stripAccents(`${merchant} ${description} ${fullText}`);
  const merchantNorm = stripAccents(merchant);

  const scores = new Map<ExpenseCategory, number>();
  const addScore = (cat: ExpenseCategory, pts: number) => {
    scores.set(cat, (scores.get(cat) ?? 0) + pts);
  };

  const countMatches = (text: string, regex: RegExp): number => {
    const m = text.match(new RegExp(regex.source, 'g'));
    return m ? m.length : 0;
  };

  // Combustível
  const fuelHits = countMatches(
    combined,
    /\b(posto|auto\s+posto|gasolina|etanol|alcool|diesel|gnv|combustivel|abastecimento|shell|ipiranga|petrobras|br\s+distribuidora|ale\s+combustiveis|raizen|vibra)\b/,
  );
  if (fuelHits > 0) addScore('Combustível', fuelHits * 15);
  if (/\b(posto|auto\s+posto|combustiv)\b/.test(merchantNorm)) addScore('Combustível', 25);

  // Energia
  const energyHits = countMatches(
    combined,
    /\b(energia\s+eletrica|conta\s+de\s+luz|kwh|enel|cemig|cpfl|light|celesc|copel|coelba|equatorial|energisa|neoenergia|eletropaulo|edp)\b/,
  );
  if (energyHits > 0) addScore('Energia', energyHits * 18);

  // Água
  const waterHits = countMatches(
    combined,
    /\b(conta\s+de\s+agua|saneamento|esgoto|sabesp|copasa|sanepar|cedae|embasa|compesa|cagece|caesb|corsan|m3\s+agua)\b/,
  );
  if (waterHits > 0) addScore('Água', waterHits * 18);

  // Aluguel
  const rentHits = countMatches(
    combined,
    /\b(aluguel|locacao|imobiliaria|condominio|iptu|arrendamento)\b/,
  );
  if (rentHits > 0) addScore('Aluguel', rentHits * 18);

  // Transporte
  const transportHits = countMatches(
    combined,
    /\b(uber|99pop|99app|taxi|estacionamento|pedagio|sem\s+parar|veloe|conectcar|passagem|rodoviaria|onibus|metro|frete|motoboy|loggi|lalamove|correios|transportadora)\b/,
  );
  if (transportHits > 0) addScore('Transporte', transportHits * 16);

  // Manutenção (oficina, peças, mecânica, material de construção)
  const maintHits = countMatches(
    combined,
    /\b(manutencao|conserto|reparo|oficina|mecanica|autopecas|auto\s+pecas|troca\s+de\s+oleo|pneu|alinhamento|borracharia|eletricista|encanador|ferragem|parafuso|ferramenta|assistencia\s+tecnica|reforma|material\s+de\s+construcao|construcao|cimento|tinta|areia|hidraulica|leroy|telhanorte)\b/,
  );
  if (maintHits > 0) addScore('Manutenção', maintHits * 15);
  if (/\b(oficina|mecanica|pecas|construcao|ferragem)\b/.test(merchantNorm)) {
    addScore('Manutenção', 22);
  }

  // Alimentação (restaurante, lanchonete, delivery, padaria, refeições)
  const foodHits = countMatches(
    combined,
    /\b(restaurante|lanchonete|padaria|panificadora|cafeteria|cafe|almoco|jantar|refeicao|marmita|marmitex|pizzaria|churrascaria|hamburgueria|burger|ifood|rappi|delivery|sorveteria|acai|hortifruti|suco|lanche|pastel|self\s*service|prato\s+feito|sabor|sabores|bistro|cantina|cozinha|gastronomia|grill|rotisserie|confeitaria|doceria)\b/,
  );
  if (foodHits > 0) addScore('Alimentação', foodHits * 14);
  if (/\b(restaurante|lanchonete|padaria|panificadora|pizzaria|churrascaria|cafeteria|bistro|cantina)\b/.test(merchantNorm)) {
    addScore('Alimentação', 24);
  }

  // Mercadorias (atacado, estoque, embalagens, revenda, supermercado/mercadinho)
  const wholesaleHits = countMatches(
    combined,
    /\b(mercadoria|atacado|atacadao|assai|makro|tenda\s+atacado|roldao|estoque|revenda|embalagem|embalagens|sacola|caixa\s+papelao|fardo|insumo|materia\s+prima)\b/,
  );
  if (wholesaleHits > 0) addScore('Mercadorias', wholesaleHits * 16);

  const marketHits = countMatches(
    combined,
    /\b(supermercado|hipermercado|mercadinho|mercado|mercearia|minimercado)\b/,
  );
  if (marketHits > 0) {
    // Se tiver itens claros de refeição pronta/lanche sem atacado, tende a Alimentação; caso contrário Mercadorias
    if (foodHits > wholesaleHits && /\b(almoco|refeicao|marmita|lanche|padaria)\b/.test(combined)) {
      addScore('Alimentação', marketHits * 12);
    } else {
      addScore('Mercadorias', marketHits * 14);
    }
  }

  // Fornecedores
  const supplierHits = countMatches(
    combined,
    /\b(fornecedor|distribuidora|industria|comercio\s+atacadista|representacao|importadora|fabrica)\b/,
  );
  if (supplierHits > 0) addScore('Fornecedores', supplierHits * 16);

  // Funcionários
  const staffHits = countMatches(
    combined,
    /\b(salario|folha\s+de\s+pagamento|holerite|adiantamento|vale\s+transporte|vale\s+alimentacao|vale\s+refeicao|fgts|inss|ferias|rescisao|funcionario|colaborador)\b/,
  );
  if (staffHits > 0) addScore('Funcionários', staffHits * 16);

  let bestCategory: ExpenseCategory | '' = '';
  let bestScore = 0;

  for (const [cat, score] of scores.entries()) {
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  return bestScore >= 12 ? bestCategory : '';
}

function extractDescription(lines: string[], merchant: string): string {
  const itemStopWords =
    /subtotal|valor\s+total|total\s+a\s+pagar|troco|pagamento|cartao|credito|debito|pix|dinheiro|cnpj|cpf|chave|tributos|consumidor|obrigado/i;

  const picked: string[] = [];
  for (const line of lines) {
    const clean = line.replace(/\s+/g, ' ').trim();
    if (clean.length < 4 || clean.length > 60) continue;
    if (merchant && clean.toLowerCase() === merchant.toLowerCase()) continue;

    const norm = stripAccents(clean);
    if (itemStopWords.test(norm)) continue;

    const numberedItem = clean.match(
      /^(?:\d{1,3}\s+)(?:\d{4,14}\s+)?([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9\s/.-]{3,40})/,
    );
    if (numberedItem && numberedItem[1]) {
      const itemName = numberedItem[1]
        .replace(/\s+\d+(?:[.,]\d+)?(?:\s*(?:L|KG|UN|PC|CX|X)\b)?.*$/i, '')
        .trim();
      if (itemName.length >= 3 && !picked.includes(itemName)) {
        picked.push(itemName);
      }
    }

    if (picked.length >= 2) break;
  }

  if (picked.length > 0) {
    return picked.join(', ');
  }

  return '';
}

export function buildNormalizedDiagnosticText(rawText: string): string {
  return rawText
    .split(/\r?\n/)
    .map((line) => normalizeKeywordText(cleanLineForMoneyExtraction(line)).trim())
    .filter((line) => line.length > 0)
    .join('\n');
}

export function parseBrazilianReceipt(rawText: string): OcrExtractionResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      amount: null,
      date: null,
      merchant: '',
      description: '',
      category: '',
      rawText: '',
      normalizedText: '',
    };
  }

  // Extração independente por campo
  const amount = extractTotalAmount(lines);
  const date = extractDateISO(lines);
  const merchant = extractMerchant(lines);
  const description = extractDescription(lines, merchant);
  const category = suggestCategory(rawText, merchant, description);

  return {
    amount,
    date,
    merchant,
    description,
    category,
    rawText: rawText.trim(),
    normalizedText: buildNormalizedDiagnosticText(rawText),
  };
}
