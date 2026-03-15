import {
  MercadoPagoConfig,
  Payment,
  PaymentRefund,
  CardToken,
} from "mercadopago";
import Env from "@ioc:Adonis/Core/Env";
import Logger from "@ioc:Adonis/Core/Logger";
import {
  IGatewayService,
  GatewayPaymentPayload,
  GatewayPaymentResponse,
  GatewayRefundResponse,
} from "Contracts/IGatewayService";

/**
 * MercadoPagoService — Gateway 2 (priority=2, fallback)
 *
 * SDK: mercadopago v2
 *
 * Exports corretos conforme estrutura real do pacote:
 *   Payment        → mercadopago (export nomeado)
 *   PaymentRefund  → mercadopago (export nomeado) — path: dist/clients/paymentRefund
 *   CardToken      → mercadopago (export nomeado) — path: dist/clients/cardToken
 *
 * Fluxo de cobrança (server-side, sandbox):
 *   1. CardToken.create()    → tokeniza os dados brutos do cartão
 *   2. Payment.create()      → cria o pagamento com o token
 *
 * Fluxo de cobrança (produção):
 *   O token é gerado pelo SDK JS do MP no frontend.
 *   O backend recebe apenas o token e executa apenas o passo 2.
 *
 * Reembolso:
 *   PaymentRefund.create({ payment_id, body: {} }) → reembolso total
 *
 * Variáveis de ambiente:
 *   MP_ACCESS_TOKEN      — TEST-... (sandbox) | APP_USR-... (produção)
 *   MP_WEBHOOK_SECRET    — chave para validar assinatura dos webhooks
 *   MP_NOTIFICATION_URL  — URL pública para o MP notificar via webhook
 */
export default class MercadoPagoService implements IGatewayService {
  public readonly slug = "mercadopago";

  private paymentClient: Payment;
  private refundClient: PaymentRefund;
  private cardTokenClient: CardToken;

  constructor() {
    const config = new MercadoPagoConfig({
      accessToken: Env.get("MP_ACCESS_TOKEN"),
      options: { timeout: 10000 },
    });

    this.paymentClient = new Payment(config);
    this.refundClient = new PaymentRefund(config);
    this.cardTokenClient = new CardToken(config);
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // charge
  // ─────────────────────────────────────────────────────────────────────────────

  public async charge(
    payload: GatewayPaymentPayload,
  ): Promise<GatewayPaymentResponse> {
    try {
      // Passo 1: Tokenizar o cartão via CardToken (sandbox / server-side)
      // Em produção: o token chega pronto do frontend via SDK JS do MP
      const cardToken = await this.tokenizeCard(payload);

      // Passo 2: Criar pagamento com o token
      const idempotencyKey = `mp-charge-${payload.email}-${payload.amount}-${Date.now()}`;

      const response = await this.paymentClient.create({
        body: {
          transaction_amount: payload.amount / 100,
          token: cardToken,
          installments: 1,
          payment_method_id: this.detectCardBrand(payload.cardNumber),
          payer: {
            email: payload.email,
            identification: {
              type: "CPF",
              number: "00000000000", // Em produção receba o CPF do cliente
            },
          },
          notification_url: Env.get("MP_NOTIFICATION_URL", "") || undefined,
          metadata: { customer_name: payload.name },
        },
        requestOptions: { idempotencyKey },
      });

      const approvedStatuses = ["approved", "authorized"];
      if (!approvedStatuses.includes(response.status ?? "")) {
        throw new Error(
          `MercadoPago payment not approved. status=${response.status}, detail=${response.status_detail}`,
        );
      }

      const lastFour =
        (response as any).card?.last_four_digits ??
        payload.cardNumber.slice(-4);

      Logger.info(
        { paymentId: response.id, status: response.status },
        "MercadoPago charge succeeded",
      );

      return {
        externalId: String(response.id),
        status: response.status ?? "approved",
        cardLastNumbers: lastFour,
      };
    } catch (error) {
      Logger.error({ err: error }, "MercadoPago charge failed");
      throw error;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // refund
  // PaymentRefund.create espera: { payment_id, body?, requestOptions? }
  // body vazio = reembolso total; body: { amount } = reembolso parcial
  // ─────────────────────────────────────────────────────────────────────────────

  public async refund(externalId: string): Promise<GatewayRefundResponse> {
    try {
      const response = await this.refundClient.create({
        payment_id: Number(externalId),
        requestOptions: {
          idempotencyKey: `mp-refund-${externalId}-${Date.now()}`,
        },
      });

      Logger.info(
        { refundId: response.id, paymentId: externalId },
        "MercadoPago refund succeeded",
      );
      return { success: true };
    } catch (error) {
      Logger.error({ err: error, externalId }, "MercadoPago refund failed");
      return { success: false, message: error.message };
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // tokenizeCard — usa CardToken client do SDK (dist/clients/cardToken)
  // Converte dados brutos do cartão em token de uso único.
  // ─────────────────────────────────────────────────────────────────────────────

  private async tokenizeCard(payload: GatewayPaymentPayload): Promise<string> {
    const response = await this.cardTokenClient.create({
      body: {
        card_number: payload.cardNumber,
        security_code: payload.cvv,
        expiration_month: "12",
        expiration_year: "2027",
      },
    });

    if (!response.id) {
      throw new Error(
        "MercadoPago card tokenization failed: no token returned",
      );
    }

    return response.id;
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // detectCardBrand — mapeia BIN ao payment_method_id do MP
  // ─────────────────────────────────────────────────────────────────────────────

  private detectCardBrand(cardNumber: string): string {
    const num = cardNumber.replace(/\s/g, "");

    if (/^4/.test(num)) return "visa";
    if (/^5[1-5]/.test(num)) return "master";
    if (/^3[47]/.test(num)) return "amex";
    if (/^6(?:011|5)/.test(num)) return "elo";
    if (/^(?:2131|1800|35)/.test(num)) return "jcb";

    return "master"; // fallback para cartões de teste Mastercard do MP
  }
}
