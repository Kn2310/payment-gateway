import { test } from "@japa/runner";

/**
 * StripeService — testes unitários
 * O cliente Stripe é mockado — não requer credenciais reais.
 */

let mockIntentStatus = "succeeded";
let mockRefundStatus = "succeeded";
let throwCardError = false;

const mockStripeClient = {
  paymentMethods: {
    create: async () => ({ id: "pm_mock", card: { last4: "4242" } }),
  },
  paymentIntents: {
    create: async () => {
      if (throwCardError) {
        const err: any = new Error("Your card was declined.");
        err.type = "StripeCardError";
        err.code = "card_declined";
        throw err;
      }
      return { id: "pi_test_mock", status: mockIntentStatus };
    },
  },
  refunds: {
    create: async () => ({ id: "re_mock", status: mockRefundStatus }),
  },
  webhooks: {
    constructEvent: () => ({
      id: "evt_test",
      type: "payment_intent.succeeded",
      data: { object: { id: "pi_test_123" } },
    }),
  },
};

function buildService() {
  const {
    default: StripeService,
  } = require("App/Services/Gateways/StripeService");
  const svc = new StripeService();
  (svc as any).client = mockStripeClient;
  return svc;
}

const dummyPayload = {
  amount: 5000,
  name: "Test User",
  email: "test@test.com",
  cardNumber: "4242424242424242",
  cvv: "123",
};

test.group("StripeService", (group) => {
  group.each.setup(() => {
    mockIntentStatus = "succeeded";
    mockRefundStatus = "succeeded";
    throwCardError = false;
  });

  test('slug é "stripe"', ({ assert }) => {
    assert.equal(buildService().slug, "stripe");
  });

  test("charge() retorna externalId e cardLastNumbers no sucesso", async ({
    assert,
  }) => {
    const result = await buildService().charge(dummyPayload);
    assert.equal(result.externalId, "pi_test_mock");
    assert.equal(result.status, "succeeded");
    assert.equal(result.cardLastNumbers, "4242");
  });

  test("charge() lança erro quando intent não é succeeded", async ({
    assert,
  }) => {
    mockIntentStatus = "requires_action";
    try {
      await buildService().charge(dummyPayload);
      assert.fail("Deveria ter lançado erro");
    } catch (err) {
      assert.include(err.message, "requires_action");
    }
  });

  test("charge() propaga StripeCardError quando cartão é recusado", async ({
    assert,
  }) => {
    throwCardError = true;
    try {
      await buildService().charge(dummyPayload);
      assert.fail("Deveria ter lançado erro");
    } catch (err) {
      assert.include(err.message, "declined");
    }
  });

  test("refund() retorna success: true no sucesso", async ({ assert }) => {
    const result = await buildService().refund("pi_test_mock");
    assert.isTrue(result.success);
  });

  test("refund() retorna success: false quando status não é succeeded", async ({
    assert,
  }) => {
    mockRefundStatus = "failed";
    mockStripeClient.refunds.create = async () => ({
      id: "re_failed",
      status: "failed",
    });
    const result = await buildService().refund("pi_test_mock");
    assert.isFalse(result.success);
  });
});
