import { test } from "@japa/runner";

/**
 * MercadoPagoService — testes unitários
 *
 * SDK do MP e chamada de tokenização são mockados — sem rede real.
 *
 * Fluxo real do service:
 *   1. tokenizeCard() → POST /v1/card_tokens (mockado aqui)
 *   2. paymentClient.create() com o token retornado (mockado aqui)
 *   3. refundClient.create() para reembolso (mockado aqui)
 */

let mockPaymentStatus = "approved";
let throwOnCharge = false;
let throwOnTokenize = false;

const dummyPayload = {
  amount: 9990, // centavos
  name: "João Teste",
  email: "joao@teste.com",
  cardNumber: "5569000000006063",
  cvv: "123",
};

function buildService() {
  const {
    default: MercadoPagoService,
  } = require("App/Services/Gateways/MercadoPagoService");
  const svc = new MercadoPagoService();

  // Mock tokenizeCard (método privado)
  (svc as any).tokenizeCard = async () => {
    if (throwOnTokenize) throw new Error("Card tokenization failed");
    return "card_token_mock_abc123";
  };

  // Mock Payment SDK
  (svc as any).paymentClient = {
    create: async () => {
      if (throwOnCharge) throw new Error("Simulated MP API error");
      return {
        id: 987654321,
        status: mockPaymentStatus,
        status_detail:
          mockPaymentStatus === "approved"
            ? "accredited"
            : "cc_rejected_other_reason",
        card: { last_four_digits: "6063" },
      };
    },
  };

  // Mock Refund SDK
  (svc as any).refundClient = {
    create: async () => ({ id: 111222333, status: "approved" }),
  };

  return svc;
}

test.group("MercadoPagoService", (group) => {
  group.each.setup(() => {
    mockPaymentStatus = "approved";
    throwOnCharge = false;
    throwOnTokenize = false;
  });

  test('slug é "mercadopago"', ({ assert }) => {
    assert.equal(buildService().slug, "mercadopago");
  });

  test("charge() retorna externalId e cardLastNumbers no sucesso", async ({
    assert,
  }) => {
    const result = await buildService().charge(dummyPayload);
    assert.equal(result.externalId, "987654321");
    assert.equal(result.status, "approved");
    assert.equal(result.cardLastNumbers, "6063");
  });

  test("charge() converte centavos para reais antes de enviar ao MP", async ({
    assert,
  }) => {
    let capturedAmount: number | undefined;
    const svc = buildService();
    (svc as any).paymentClient.create = async (params: any) => {
      capturedAmount = params.body.transaction_amount;
      return { id: 1, status: "approved", card: { last_four_digits: "6063" } };
    };
    await svc.charge({ ...dummyPayload, amount: 9990 });
    assert.equal(capturedAmount, 99.9); // 9990 centavos → R$ 99,90
  });

  test("charge() usa o token retornado por tokenizeCard()", async ({
    assert,
  }) => {
    let capturedToken: string | undefined;
    const svc = buildService();
    (svc as any).paymentClient.create = async (params: any) => {
      capturedToken = params.body.token;
      return { id: 1, status: "approved", card: { last_four_digits: "6063" } };
    };
    await svc.charge(dummyPayload);
    assert.equal(capturedToken, "card_token_mock_abc123");
  });

  test("charge() lança erro quando tokenização falha", async ({ assert }) => {
    throwOnTokenize = true;
    try {
      await buildService().charge(dummyPayload);
      assert.fail("Deveria ter lançado erro");
    } catch (err) {
      assert.include(err.message, "tokenization failed");
    }
  });

  test("charge() lança erro quando status é rejected", async ({ assert }) => {
    mockPaymentStatus = "rejected";
    try {
      await buildService().charge(dummyPayload);
      assert.fail("Deveria ter lançado erro");
    } catch (err) {
      assert.include(err.message, "not approved");
    }
  });

  test("charge() propaga erro da API do MP", async ({ assert }) => {
    throwOnCharge = true;
    try {
      await buildService().charge(dummyPayload);
      assert.fail("Deveria ter lançado erro");
    } catch (err) {
      assert.include(err.message, "Simulated MP API error");
    }
  });

  test("refund() retorna success: true no sucesso", async ({ assert }) => {
    const result = await buildService().refund("987654321");
    assert.isTrue(result.success);
  });

  test("refund() retorna success: false quando SDK lança erro", async ({
    assert,
  }) => {
    const svc = buildService();
    (svc as any).refundClient.create = async () => {
      throw new Error("Refund rejected by MP");
    };
    const result = await svc.refund("987654321");
    assert.isFalse(result.success);
    assert.include(result.message, "Refund rejected");
  });

  test("detectCardBrand() identifica Visa corretamente", ({ assert }) => {
    const svc = buildService();
    assert.equal((svc as any).detectCardBrand("4111111111111111"), "visa");
  });

  test("detectCardBrand() identifica Mastercard corretamente", ({ assert }) => {
    const svc = buildService();
    assert.equal((svc as any).detectCardBrand("5569000000006063"), "master");
  });
});
