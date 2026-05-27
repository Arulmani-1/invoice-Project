import type { Client, Product, Quote } from "../../src/types/index";

const STORAGE_KEYS = {
  CLIENTS: "clients_data",
  PRODUCTS: "quote_app_products",
  QUOTES: "quote_app_quotes",
  QUOTE_COUNTER: "quote_app_quote_counter",
};

// Generic storage functions
const getFromStorage = <T>(key: string): T[] => {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
};

const saveToStorage = <T>(key: string, data: T[]): void => {
  localStorage.setItem(key, JSON.stringify(data));
};

// Client operations
export const getClients = (): Client[] =>
  getFromStorage<Client>(STORAGE_KEYS.CLIENTS);

export const saveClient = (
  client: Omit<Client, "id" | "createdAt" | "updatedAt">
): Client => {
  const clients = getClients();
  const newClient: Client = {
    ...client,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  clients.push(newClient);
  saveToStorage(STORAGE_KEYS.CLIENTS, clients);
  return newClient;
};

export const updateClient = (
  id: string,
  client: Partial<Client>
): Client | null => {
  const clients = getClients();
  const index = clients.findIndex((c) => c.id === id);
  if (index === -1) return null;

  clients[index] = {
    ...clients[index],
    ...client,
    updatedAt: new Date().toISOString(),
  };
  saveToStorage(STORAGE_KEYS.CLIENTS, clients);
  return clients[index];
};

export const deleteClient = (id: string): boolean => {
  const clients = getClients();
  const filtered = clients.filter((c) => c.id !== id);
  if (filtered.length === clients.length) return false;
  saveToStorage(STORAGE_KEYS.CLIENTS, filtered);
  return true;
};

// Product operations
export const getProducts = (): Product[] =>
  getFromStorage<Product>(STORAGE_KEYS.PRODUCTS);

export const saveProduct = (
  product: Omit<Product, "id" | "createdAt" | "updatedAt">
): Product => {
  const products = getProducts();
  const newProduct: Product = {
    ...product,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  products.push(newProduct);
  saveToStorage(STORAGE_KEYS.PRODUCTS, products);
  return newProduct;
};

export const updateProduct = (
  id: string,
  product: Partial<Product>
): Product | null => {
  const products = getProducts();
  const index = products.findIndex((p) => p.id === id);
  if (index === -1) return null;

  products[index] = {
    ...products[index],
    ...product,
    updatedAt: new Date().toISOString(),
  };
  saveToStorage(STORAGE_KEYS.PRODUCTS, products);
  return products[index];
};

export const deleteProduct = (id: string): boolean => {
  const products = getProducts();
  const filtered = products.filter((p) => p.id !== id);
  if (filtered.length === products.length) return false;
  saveToStorage(STORAGE_KEYS.PRODUCTS, filtered);
  return true;
};

// Quote operations
export const getQuotes = (): Quote[] =>
  getFromStorage<Quote>(STORAGE_KEYS.QUOTES);

export const generateQuoteNumber = (): string => {
  const counter = localStorage.getItem(STORAGE_KEYS.QUOTE_COUNTER);
  const num = counter ? parseInt(counter) + 1 : 1;
  localStorage.setItem(STORAGE_KEYS.QUOTE_COUNTER, num.toString());
  return `QT-${num.toString().padStart(4, "0")}`;
};

export const saveQuote = (
  quote: Omit<Quote, "id" | "createdAt" | "updatedAt">
): Quote => {
  const quotes = getQuotes();
  const newQuote: Quote = {
    ...quote,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  quotes.push(newQuote);
  saveToStorage(STORAGE_KEYS.QUOTES, quotes);
  return newQuote;
};

export const updateQuote = (
  id: string,
  quote: Partial<Quote>
): Quote | null => {
  const quotes = getQuotes();
  const index = quotes.findIndex((q) => q.id === id);
  if (index === -1) return null;

  quotes[index] = {
    ...quotes[index],
    ...quote,
    updatedAt: new Date().toISOString(),
  };
  saveToStorage(STORAGE_KEYS.QUOTES, quotes);
  return quotes[index];
};

export const deleteQuote = (id: string): boolean => {
  const quotes = getQuotes();
  const filtered = quotes.filter((q) => q.id !== id);
  if (filtered.length === quotes.length) return false;
  saveToStorage(STORAGE_KEYS.QUOTES, filtered);
  return true;
};

export const getQuotesByNumber = (quoteNumber: string): Quote[] => {
  const quotes = getQuotes();
  return quotes
    .filter((q) => q.quoteNumber === quoteNumber)
    .sort((a, b) => a.revision - b.revision);
};

export const createRevision = (quoteId: string): Quote | null => {
  const quotes = getQuotes();
  const originalQuote = quotes.find((q) => q.id === quoteId);
  if (!originalQuote) return null;

  const existingRevisions = getQuotesByNumber(originalQuote.quoteNumber);
  const newRevision = Math.max(...existingRevisions.map((q) => q.revision)) + 1;

  const revisedQuote: Quote = {
    ...originalQuote,
    id: crypto.randomUUID(),
    revision: newRevision,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  quotes.push(revisedQuote);
  saveToStorage(STORAGE_KEYS.QUOTES, quotes);
  return revisedQuote;
};
