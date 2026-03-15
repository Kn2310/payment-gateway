export interface GatewayPaymentPayload {
  amount: number          // value in cents
  name: string
  email: string
  cardNumber: string
  cvv: string
  expiryMonth?: number   // 1–12  (required by Stripe & MP, optional for mock gateways)
  expiryYear?: number    // 4-digit year
  document?: string      // CPF/CNPJ — required by MercadoPago in production
}

export interface GatewayPaymentResponse {
  externalId: string
  status: string
  cardLastNumbers: string
}

export interface GatewayRefundResponse {
  success: boolean
  message?: string
}

export interface IGatewayService {
  readonly slug: string
  charge(payload: GatewayPaymentPayload): Promise<GatewayPaymentResponse>
  refund(externalId: string): Promise<GatewayRefundResponse>
}