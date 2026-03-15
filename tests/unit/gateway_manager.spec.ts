import { test } from "@japa/runner";
import Database from "@ioc:Adonis/Lucid/Database";
import Gateway from "App/Models/Gateway";
import GatewayManager from "App/Services/GatewayManager";
import {
  IGatewayService,
  GatewayPaymentPayload,
} from "Contracts/IGatewayService";

// ── Mocks ─────────────────────────────────────────────────────────────────────

class MockStripeSuccess implements IGatewayService {
  public readonly slug = "stripe";
  public async charge(payload: GatewayPaymentPayload) {
    return {
      externalId: "pi_test_stripe_ok",
      status: "succeeded",
      cardLastNumbers: payload.cardNumber.slice(-4),
    };
  }
  public async refund() {
    return { success: true };
  }
}

class MockMercadoPagoSuccess implements IGatewayService {
  public readonly slug = "mercadopago";
  public async charge(payload: GatewayPaymentPayload) {
    return {
      externalId: "987654321",
      status: "approved",
      cardLastNumbers: payload.cardNumber.slice(-4),
    };
  }
  public async refund() {
    return { success: true };
  }
}

class MockStripeFail implements IGatewayService {
  public readonly slug = "stripe";
  public async charge(): Promise<never> {
    throw new Error("Stripe card declined");
  }
  public async refund() {
    return { success: false, message: "Stripe refund error" };
  }
}

class MockMercadoPagoFail implements IGatewayService {
  public readonly slug = "mercadopago";
  public async charge(): Promise<never> {
    throw new Error("MP payment rejected");
  }
  public async refund() {
    return { success: false, message: "MP refund error" };
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function seedGateways() {
  await Gateway.createMany([
    { name: "Stripe", slug: "stripe", isActive: true, priority: 1 },
    { name: "Mercado Pago", slug: "mercadopago", isActive: true, priority: 2 },
  ]);
}

const dummyPayload: GatewayPaymentPayload = {
  amount: 9990,
  name: "Test User",
  email: "test@test.com",
  cardNumber: "4111111111111111",
  cvv: "123",
};

// ── Tests ─────────────────────────────────────────────────────────────────────

test.group("GatewayManager — Stripe + MercadoPago", (group) => {
  group.each.setup(async () => {
    await Database.beginGlobalTransaction();
    return () => Database.rollbackGlobalTransaction();
  });

  test("usa Stripe (priority=1) quando disponível", async ({ assert }) => {
    await seedGateways();

    const manager = new GatewayManager();
    (manager as any).registry.set("stripe", new MockStripeSuccess());
    (manager as any).registry.set("mercadopago", new MockMercadoPagoSuccess());

    const { result, gateway } = await manager.charge(dummyPayload);

    assert.equal(gateway.slug, "stripe");
    assert.equal(result.externalId, "pi_test_stripe_ok");
    assert.equal(result.status, "succeeded");
  });

  test("cai para MercadoPago quando Stripe falha", async ({ assert }) => {
    await seedGateways();

    const manager = new GatewayManager();
    (manager as any).registry.set("stripe", new MockStripeFail());
    (manager as any).registry.set("mercadopago", new MockMercadoPagoSuccess());

    const { result, gateway } = await manager.charge(dummyPayload);

    assert.equal(gateway.slug, "mercadopago");
    assert.equal(result.externalId, "987654321");
    assert.equal(result.status, "approved");
  });

  test("lança erro quando Stripe e MercadoPago falham", async ({ assert }) => {
    await seedGateways();

    const manager = new GatewayManager();
    (manager as any).registry.set("stripe", new MockStripeFail());
    (manager as any).registry.set("mercadopago", new MockMercadoPagoFail());

    try {
      await manager.charge(dummyPayload);
      assert.fail("Deveria ter lançado erro");
    } catch (error) {
      assert.include(error.message, "All gateways failed");
      assert.include(error.message, "Stripe card declined");
      assert.include(error.message, "MP payment rejected");
    }
  });

  test("pula Stripe inativo e usa MercadoPago diretamente", async ({
    assert,
  }) => {
    await Gateway.createMany([
      { name: "Stripe", slug: "stripe", isActive: false, priority: 1 },
      {
        name: "Mercado Pago",
        slug: "mercadopago",
        isActive: true,
        priority: 2,
      },
    ]);

    const manager = new GatewayManager();
    (manager as any).registry.set("stripe", new MockStripeFail());
    (manager as any).registry.set("mercadopago", new MockMercadoPagoSuccess());

    const { gateway } = await manager.charge(dummyPayload);

    assert.equal(gateway.slug, "mercadopago");
  });

  test("reembolso usa o gateway correto pelo slug", async ({ assert }) => {
    const manager = new GatewayManager();
    (manager as any).registry.set("stripe", new MockStripeSuccess());
    (manager as any).registry.set("mercadopago", new MockMercadoPagoSuccess());

    const stripeRefund = await manager.refund("stripe", "pi_test_stripe_ok");
    assert.isTrue(stripeRefund.success);

    const mpRefund = await manager.refund("mercadopago", "987654321");
    assert.isTrue(mpRefund.success);
  });

  test("lança erro se slug do gateway não existe no registry", async ({
    assert,
  }) => {
    const manager = new GatewayManager();

    try {
      await manager.refund("gateway_inexistente", "some-id");
      assert.fail("Deveria ter lançado erro");
    } catch (error) {
      assert.include(error.message, "No service registered for gateway slug");
    }
  });
});
