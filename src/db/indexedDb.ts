import {Expense} from '../types/expense';
import {getEffectiveLocalDate} from '../utils/formatters';

const DB_NAME = 'gastei-db';
const DB_VERSION = 1;
const STORE_NAME = 'expenses';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB não suportado neste navegador.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, {keyPath: 'id'});
        store.createIndex('date', 'date', {unique: false});
        store.createIndex('category', 'category', {unique: false});
        store.createIndex('createdAt', 'createdAt', {unique: false});
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Erro ao abrir banco local.'));
  });
}

export async function getAllExpenses(): Promise<Expense[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      const items = (request.result as Expense[]) ?? [];
      items.sort((a, b) => {
        const dateA = getEffectiveLocalDate(a.date, a.createdAt);
        const dateB = getEffectiveLocalDate(b.date, b.createdAt);
        if (dateA !== dateB) return dateB.localeCompare(dateA);
        return b.createdAt - a.createdAt;
      });
      resolve(items);
    };
    request.onerror = () => reject(request.error ?? new Error('Erro ao carregar despesas.'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveExpense(expense: Expense): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(expense);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('Erro ao salvar despesa.'));
    tx.oncomplete = () => db.close();
  });
}

export async function deleteExpenseById(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error ?? new Error('Erro ao excluir despesa.'));
    tx.oncomplete = () => db.close();
  });
}

/**
 * Redimensiona e comprime a imagem do comprovante para JPEG mantendo alta nitidez
 * de leitura sem sobrecarregar o armazenamento IndexedDB no celular.
 */
export async function optimizeReceiptImage(input: Blob): Promise<Blob> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(input);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      let {width, height} = img;

      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(input);
        return;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          resolve(blob ?? input);
        },
        'image/jpeg',
        0.86,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(input);
    };

    img.src = url;
  });
}
