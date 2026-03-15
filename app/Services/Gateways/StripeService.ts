import Stripe from "stripe";
import Env from "@ioc:Adonis/Core/Env";
import Logger from "@ioc:Adonis/Core/Logger";
import {
  IGatewayService,
  GatewayPaymentPayload,
  GatewayPaymentResponse,
  GatewayRefundResponse,
} from "Contracts/IGatewayService";

export default class StripeService implements IGatewayService {
  public readonly slug = "stripe";
  private client: Stripe;

  constructor() {
    this.client = new Stripe(Env.get("STRIPE_SECRET_KEY"), {
      typescript: true,
    });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // charge
  // ─────────────────────────────────────────────────────────────────────────────

  public async charge(
    payload: GatewayPaymentPayload,
  ): Promise<GatewayPaymentResponse> {
    try {
      // 1. Tokenizar o cartão
      const paymentMethod = await this.client.paymentMethods.create({
        type: "card",
        card: {
          number: payload.cardNumber,
          exp_month: 12, // Em produção receba via Stripe.js
          exp_year: 2027,
          cvc: payload.cvv,
        },
        billing_details: {
          name: payload.name,
          email: payload.email,
        },
      });

      // 2. Criar e confirmar o PaymentIntent imediatamente
      const intent = await this.client.paymentIntents.create({
        amount: payload.amount,
        currency: "brl",
        payment_method: paymentMethod.id,
        confirm: true,
        automatic_payment_methods: {
          enabled: true,
          allow_redirects: "never",
        },
        metadata: {
          customer_name: payload.name,
          customer_email: payload.email,
        },
      });

      if (intent.status !== "succeeded") {
        throw new Error(`Stripe PaymentIntent status: ${intent.status}`);
      }

      const lastNumbers =
        paymentMethod.card?.last4 ?? payload.cardNumber.slice(-4);

      Logger.info({ intentId: intent.id }, "Stripe charge succeeded");

      return {
        externalId: intent.id,
        status: intent.status,
        cardLastNumbers: lastNumbers,
      };
    } catch (error) {
      if (error instanceof Stripe.errors.StripeCardError) {
        Logger.warn(
          { code: error.code, decline_code: error.decline_code },
          "Stripe card declined",
        );
      } else {
        Logger.error({ err: error }, "Stripe charge failed");
      }
      throw error;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // refund
  // ─────────────────────────────────────────────────────────────────────────────

  public async refund(externalId: string): Promise<GatewayRefundResponse> {
    try {
      const refund = await this.client.refunds.create({
        payment_intent: externalId,
      });

      if (refund.status !== "succeeded") {
        return {
          success: false,
          message: `Stripe refund status: ${refund.status}`,
        };
      }

      Logger.info(
        { refundId: refund.id, intentId: externalId },
        "Stripe refund succeeded",
      );
      return { success: true };
    } catch (error) {
      Logger.error({ err: error, externalId }, "Stripe refund failed");
      return { success: false, message: error.message };
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // constructWebhookEvent — usado pelo StripeWebhookController
  // ─────────────────────────────────────────────────────────────────────────────

  public constructWebhookEvent(
    rawBody: string | Buffer,
    signature: string,
  ): Stripe.Event {
    return this.client.webhooks.constructEvent(
      rawBody,
      signature,
      Env.get("STRIPE_WEBHOOK_SECRET"),
    );
  }
}
