import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";
import { schema, rules } from "@ioc:Adonis/Core/Validator";
import Transaction from "App/Models/Transaction";
import PaymentService from "App/Services/PaymentService";

export default class TransactionsController {
  private paymentService = new PaymentService();

  public async index({ response }: HttpContextContract) {
    const transactions = await Transaction.query()
      .preload("client")
      .preload("gateway")
      .preload("products")
      .orderBy("created_at", "desc");

    return response.ok(transactions);
  }

  public async show({ params, response }: HttpContextContract) {
    const transaction = await Transaction.query()
      .where("id", params.id)
      .preload("client")
      .preload("gateway")
      .preload("products", (q) => q.pivotColumns(["quantity", "unit_amount"]))
      .firstOrFail();

    return response.ok(transaction);
  }

  /**
   * POST /purchase  — public route
   *
   * Body:
   * {
   *   "client": { "name": "...", "email": "...", "document": "00000000000" },
   *   "card": { "number": "...", "cvv": "...", "expiry_month": 12, "expiry_year": 2028 },
   *   "items": [{ "product_id": 1, "quantity": 2 }]
   * }
   */
  public async purchase({ request, response }: HttpContextContract) {
    const purchaseSchema = schema.create({
      client: schema.object().members({
        name: schema.string({ trim: true }, [rules.minLength(2)]),
        email: schema.string({ trim: true }, [rules.email()]),
        document: schema.string.optional({ trim: true }), // CPF/CNPJ for MercadoPago
      }),
      card: schema.object().members({
        number: schema.string({}, [rules.minLength(16), rules.maxLength(19)]),
        cvv: schema.string({}, [rules.minLength(3), rules.maxLength(4)]),
        expiry_month: schema.number.optional([rules.range(1, 12)]),
        expiry_year: schema.number.optional([rules.range(2024, 2040)]),
      }),
      items: schema.array([rules.minLength(1)]).members(
        schema.object().members({
          product_id: schema.number([rules.unsigned()]),
          quantity: schema.number([rules.unsigned(), rules.range(1, 100)]),
        }),
      ),
    });

    const data = await request.validate({ schema: purchaseSchema });

    try {
      const transaction = await this.paymentService.purchase({
        clientName: data.client.name,
        clientEmail: data.client.email,
        clientDocument: data.client.document,
        cardNumber: data.card.number.replace(/\s/g, ""),
        cvv: data.card.cvv,
        expiryMonth: data.card.expiry_month,
        expiryYear: data.card.expiry_year,
        items: data.items.map((i) => ({
          productId: i.product_id,
          quantity: i.quantity,
        })),
      });

      return response.created({
        id: transaction.id,
        status: transaction.status,
        amount: transaction.amount,
        amount_formatted: `R$ ${(transaction.amount / 100).toFixed(2)}`,
        gateway: transaction.gateway.name,
        client: transaction.client,
        products: transaction.products,
        card_last_numbers: transaction.cardLastNumbers,
        created_at: transaction.createdAt,
      });
    } catch (error) {
      return response.unprocessableEntity({ message: error.message });
    }
  }

  public async refund({ params, response }: HttpContextContract) {
    try {
      const transaction = await this.paymentService.refund(params.id);
      return response.ok({
        id: transaction.id,
        status: transaction.status,
        message: "Refund processed successfully",
      });
    } catch (error) {
      return response.unprocessableEntity({ message: error.message });
    }
  }
}
