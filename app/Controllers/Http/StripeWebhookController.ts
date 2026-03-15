import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";
import Logger from "@ioc:Adonis/Core/Logger";
import Transaction, { TransactionStatus } from "App/Models/Transaction";
import WebhookLog from "App/Models/WebhookLog";
import StripeService from "App/Services/Gateways/StripeService";
import Stripe from "stripe";

/**
 * StripeWebhookController
 *
 * POST /webhooks/stripe — rota pública, sem auth middleware.
 *
 * O Stripe exige o body raw (Buffer) para validar a assinatura HMAC.
 * Configurar no Dashboard: https://dashboard.stripe.com/webhooks
 *
 * Eventos tratados:
 *   payment_intent.succeeded      → status: paid
 *   payment_intent.payment_failed → status: failed
 *   charge.refunded               → status: refunded
 *
 * Testar localmente:
 *   stripe listen --forward-to localhost:3333/webhooks/stripe
 */
export default class StripeWebhookController {
  private stripeService = new StripeService();

  public async handle({ request, response }: HttpContextContract) {
    const signature = request.header("stripe-signature");

    if (!signature) {
      return response.badRequest({
        message: "Missing stripe-signature header",
      });
    }

    let event: Stripe.Event;

    try {
      const rawBody = Buffer.from(request.raw() ?? "", "utf8");
      event = this.stripeService.constructWebhookEvent(rawBody, signature);
    } catch (err) {
      Logger.warn({ err }, "Stripe webhook: invalid signature");
      return response.unauthorized({
        message: `Invalid webhook signature: ${err.message}`,
      });
    }

    Logger.info({ type: event.type, id: event.id }, "Stripe webhook received");

    await this.logWebhook(event.type, event);

    try {
      await this.processEvent(event);
    } catch (err) {
      Logger.error(
        { err, eventType: event.type },
        "Stripe webhook processing error",
      );
      // Retorna 200 mesmo em erro interno — evita retentativas infinitas do Stripe
    }

    return response.ok({ received: true });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Event handlers
  // ─────────────────────────────────────────────────────────────────────────────

  private async processEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case "payment_intent.succeeded": {
        const intent = event.data.object as Stripe.PaymentIntent;
        await this.updateTransactionStatus(intent.id, TransactionStatus.PAID);
        break;
      }

      case "payment_intent.payment_failed": {
        const intent = event.data.object as Stripe.PaymentIntent;
        Logger.warn(
          { intentId: intent.id, reason: intent.last_payment_error?.message },
          "Stripe payment failed",
        );
        await this.updateTransactionStatus(intent.id, TransactionStatus.FAILED);
        break;
      }

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const intentId = charge.payment_intent as string;
        if (intentId) {
          await this.updateTransactionStatus(
            intentId,
            TransactionStatus.REFUNDED,
          );
        }
        break;
      }

      default:
        Logger.info(
          { type: event.type },
          "Stripe webhook: event ignored (no handler)",
        );
    }
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────────────────────

  private async updateTransactionStatus(
    externalId: string,
    status: TransactionStatus,
  ): Promise<void> {
    const transaction = await Transaction.findBy("external_id", externalId);

    if (!transaction) {
      Logger.warn({ externalId }, "Stripe webhook: transaction not found");
      return;
    }

    // Evita regressão de status (ex: refunded → paid por evento atrasado)
    if (transaction.status === TransactionStatus.REFUNDED) {
      Logger.info({ externalId }, "Stripe webhook: skipped — already refunded");
      return;
    }

    transaction.status = status;
    await transaction.save();
    Logger.info({ externalId, status }, "Stripe webhook: transaction updated");
  }

  private async logWebhook(eventType: string, payload: any): Promise<void> {
    try {
      await WebhookLog.create({
        gateway: "stripe",
        eventType,
        payload: JSON.stringify(payload),
      });
    } catch (err) {
      Logger.error({ err }, "Failed to persist Stripe webhook log");
    }
  }
}
