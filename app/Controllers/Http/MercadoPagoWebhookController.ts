import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";
import Env from "@ioc:Adonis/Core/Env";
import Logger from "@ioc:Adonis/Core/Logger";
import Transaction, { TransactionStatus } from "App/Models/Transaction";
import WebhookLog from "App/Models/WebhookLog";
import { Payment, MercadoPagoConfig } from "mercadopago";
import crypto from "crypto";

/**
 * MercadoPagoWebhookController
 *
 * POST /webhooks/mercadopago — rota pública, sem auth middleware.
 *
 * Suporta dois formatos de notificação:
 *   - Webhooks v2 (recomendado): body JSON { type, action, data: { id } }
 *   - IPN legado: query params ?topic=payment&id=XXX
 *
 * Validação de assinatura via header x-signature (HMAC-SHA256).
 * Configurar no painel: https://www.mercadopago.com.br/developers/panel/notifications
 *
 * Testar localmente:
 *   Expor com ngrok e configurar a URL no painel do MP.
 */
export default class MercadoPagoWebhookController {
  private paymentClient: Payment;

  constructor() {
    const config = new MercadoPagoConfig({
      accessToken: Env.get("MP_ACCESS_TOKEN"),
    });
    this.paymentClient = new Payment(config);
  }

  public async handle({ request, response }: HttpContextContract) {
    // ── Validar assinatura ──────────────────────────────────────────────────────
    const xSignature = request.header("x-signature");
    const xRequestId = request.header("x-request-id");

    if (xSignature && xRequestId) {
      const isValid = this.validateSignature(xSignature, xRequestId);
      if (!isValid) {
        Logger.warn("MercadoPago webhook: invalid signature");
        return response.unauthorized({ message: "Invalid webhook signature" });
      }
    }

    // ── Resolver o ID do pagamento ──────────────────────────────────────────────
    const body = request.body();
    const query = request.qs();

    let paymentId: string | null = null;

    if (body?.type === "payment" && body?.data?.id) {
      paymentId = String(body.data.id); // Webhooks v2
    } else if (query.topic === "payment" && query.id) {
      paymentId = String(query.id); // IPN legado
    }

    const eventType = body?.type ?? query?.topic ?? "unknown";
    await this.logWebhook(eventType, body ?? query);

    if (!paymentId) {
      Logger.info(
        { body, query },
        "MercadoPago webhook: no payment id — ignored",
      );
      return response.ok({ received: true });
    }

    Logger.info(
      { paymentId, action: body?.action },
      "MercadoPago webhook received",
    );

    try {
      await this.processPayment(paymentId);
    } catch (err) {
      Logger.error({ err, paymentId }, "MercadoPago webhook processing error");
    }

    return response.ok({ received: true });
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // processPayment — consulta o status real na API do MP e sincroniza
  // ─────────────────────────────────────────────────────────────────────────────

  private async processPayment(paymentId: string): Promise<void> {
    // Sempre busca o status atualizado diretamente no MP — evita spoofing
    const payment = await this.paymentClient.get({ id: paymentId });

    const statusMap: Record<string, TransactionStatus> = {
      approved: TransactionStatus.PAID,
      authorized: TransactionStatus.PAID,
      refunded: TransactionStatus.REFUNDED,
      charged_back: TransactionStatus.REFUNDED,
      cancelled: TransactionStatus.FAILED,
      rejected: TransactionStatus.FAILED,
    };

    const newStatus = statusMap[payment.status ?? ""];

    if (!newStatus) {
      Logger.info(
        { paymentId, mpStatus: payment.status },
        "MercadoPago webhook: status not mapped — skipped",
      );
      return;
    }

    const transaction = await Transaction.findBy("external_id", paymentId);

    if (!transaction) {
      Logger.warn({ paymentId }, "MercadoPago webhook: transaction not found");
      return;
    }

    if (transaction.status === TransactionStatus.REFUNDED) {
      Logger.info(
        { paymentId },
        "MercadoPago webhook: skipped — already refunded",
      );
      return;
    }

    transaction.status = newStatus;
    await transaction.save();
    Logger.info(
      { paymentId, newStatus },
      "MercadoPago webhook: transaction updated",
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // validateSignature — HMAC-SHA256 via header x-signature
  // ─────────────────────────────────────────────────────────────────────────────

  private validateSignature(xSignature: string, xRequestId: string): boolean {
    try {
      const secret = Env.get("MP_WEBHOOK_SECRET", "");
      if (!secret) return true; // sem secret configurado, pula validação

      // Formato: "ts=1234567890,v1=abc..."
      const parts = Object.fromEntries(
        xSignature.split(",").map((p) => p.split("=") as [string, string]),
      );

      const { ts, v1 } = parts;
      if (!ts || !v1) return false;

      const manifest = `id:${xRequestId};request-id:${xRequestId};ts:${ts};`;
      const expected = crypto
        .createHmac("sha256", secret)
        .update(manifest)
        .digest("hex");

      return crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  private async logWebhook(eventType: string, payload: any): Promise<void> {
    try {
      await WebhookLog.create({
        gateway: "mercadopago",
        eventType,
        payload: JSON.stringify(payload),
      });
    } catch (err) {
      Logger.error({ err }, "Failed to persist MercadoPago webhook log");
    }
  }
}
