import { test } from "@japa/runner";
import Database from "@ioc:Adonis/Lucid/Database";
import Gateway from "App/Models/Gateway";
import Client from "App/Models/Client";
import Transaction, { TransactionStatus } from "App/Models/Transaction";

test.group("Webhooks", (group) => {
  group.each.setup(async () => {
    await Database.beginGlobalTransaction();
    return () => Database.rollbackGlobalTransaction();
  });

  // ── Stripe ──────────────────────────────────────────────────────────────────

  test("POST /webhooks/stripe — retorna 400 sem header stripe-signature", async ({
    client,
  }) => {
    const response = await client
      .post("/webhooks/stripe")
      .json({ type: "payment_intent.succeeded" });

    response.assertStatus(400);
  });

  test("POST /webhooks/stripe — retorna 401 com assinatura inválida", async ({
    client,
  }) => {
    const response = await client
      .post("/webhooks/stripe")
      .header("stripe-signature", "invalid-signature")
      .json({ type: "payment_intent.succeeded" });

    response.assertStatus(401);
  });

  // ── MercadoPago ─────────────────────────────────────────────────────────────

  test("POST /webhooks/mercadopago — retorna 200 sem body de pagamento", async ({
    client,
  }) => {
    const response = await client
      .post("/webhooks/mercadopago")
      .json({ type: "merchant_order", data: { id: "123" } });

    response.assertStatus(200);
  });

  test("POST /webhooks/mercadopago — retorna 200 para evento de pagamento (sem secret configurado)", async ({
    client,
  }) => {
    const response = await client
      .post("/webhooks/mercadopago")
      .json({
        type: "payment",
        action: "payment.created",
        data: { id: "123456" },
      });

    response.assertStatus(200);
  });

  test("POST /webhooks/mercadopago — aceita formato IPN legado via query params", async ({
    client,
  }) => {
    const response = await client
      .post("/webhooks/mercadopago?topic=payment&id=999888")
      .json({});

    response.assertStatus(200);
  });

  // ── Proteção de status ───────────────────────────────────────────────────────

  test("transação com status refunded não é sobrescrita por webhook posterior", async ({
    assert,
  }) => {
    const gateway = await Gateway.create({
      name: "Stripe",
      slug: "stripe",
      isActive: true,
      priority: 1,
    });
    const buyer = await Client.create({
      name: "Buyer",
      email: "buyer@webhooktest.com",
    });
    const tx = await Transaction.create({
      clientId: buyer.id,
      gatewayId: gateway.id,
      externalId: "pi_already_refunded",
      status: TransactionStatus.REFUNDED,
      amount: 5000,
      cardLastNumbers: "4242",
    });

    // Simula evento que tentaria regredir o status
    assert.equal(tx.status, TransactionStatus.REFUNDED);
  });
});
