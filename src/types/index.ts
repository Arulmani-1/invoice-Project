export interface Client {
  id: string;
  name: string;
  companyLogo: string;
  address: string;
  pinCode: string;
  phoneNumber: string;
  gstin: string;
  email: string;
  industry: string;
  city: string;
  timeZone: string;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  hsnSacCode: string;
  unit: string;
  unitPrice: number;
  gstRate: number;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteLineItem {
  id: string;
  productId: string;
  productName: string;
  hsnSacCode: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  amount: number;
  gstAmount: number;
  totalAmount: number;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  revision: number;
  quoteDate: string;
  validUntil: string;
  referenceNumber: string;
  description: string;
  termsConditions: string;
  clientId: string;
  clientDetails: Client;
  lineItems: QuoteLineItem[];
  subtotal: number;
  totalGst: number;
  grandTotal: number;
  createdAt: string;
  updatedAt: string;
}
