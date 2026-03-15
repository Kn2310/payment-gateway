import Database from "@ioc:Adonis/Lucid/Database";
import Client from "App/Models/Client";
import Product from "App/Models/Product";
import Transaction, { TransactionStatus } from "App/Models/Transaction";
import GatewayManager from "./GatewayManager";

export interface PurchaseItem {
  productId: number;
  quantity: number;
}

export interface PurchasePayload {
  clientName: string;
  clientEmail: string;
  clientDocument?: string; // CPF — required by MercadoPago in production
  cardNumber: string;
  cvv: string;
  expiryMonth?: number;
  expiryYear?: number;
  items: PurchaseItem[];
}

export default class PaymentService {
  private gatewayManager = new GatewayManager();

  public async purchase(payload: PurchasePayload): Promise<Transaction> {
    const trx = await Database.transaction();

    try {
      // 1. Resolve or create client
      let client = await Client.findBy("email", payload.clientEmail);
      if (!client) {
        client = await Client.create(
          { name: payload.clientName, email: payload.clientEmail },
          { client: trx },
        );
      }

      // 2. Load products and calculate total server-side
      const productIds = payload.items.map((i) => i.productId);
      const products = await Product.query({ client: trx })
        .whereIn("id", productIds)
        .where("is_active", true);

      if (products.length !== productIds.length) {
        throw new Error("One or more products were not found or are inactive");
      }

      const itemMap = new Map(
        payload.items.map((i) => [i.productId, i.quantity]),
      );
      let totalAmount = 0;
      for (const product of products) {
        totalAmount += product.amount * (itemMap.get(product.id) ?? 1);
      }

      // 3. Attempt charge through gateways (with automatic fallback)
      const { result, gateway } = await this.gatewayManager.charge({
        amount: totalAmount,
        name: payload.clientName,
        email: payload.clientEmail,
        cardNumber: payload.cardNumber,
        cvv: payload.cvv,
        expiryMonth: payload.expiryMonth,
        expiryYear: payload.expiryYear,
        document: payload.clientDocument,
      });

      // 4. Persist transaction
      const transaction = await Transaction.create(
        {
          clientId: client.id,
          gatewayId: gateway.id,
          externalId: result.externalId,
          status: TransactionStatus.PAID,
          amount: totalAmount,
          cardLastNumbers: result.cardLastNumbers,
        },
        { client: trx },
      );

      // 5. Persist transaction_products pivot rows (snapshot unit price at purchase time)
      await transaction
        .useTransaction(trx)
        .related("products")
        .attach(
          Object.fromEntries(
            products.map((product) => [
              product.id,
              {
                quantity: itemMap.get(product.id) ?? 1,
                unit_amount: product.amount,
              },
            ]),
          ),
        );

      await trx.commit();

      await transaction.load("client");
      await transaction.load("gateway");
      await transaction.load("products");
      return transaction;
    } catch (error) {
      await trx.rollback();
      throw error;
    }
  }

  public async refund(transactionId: number): Promise<Transaction> {
    const transaction = await Transaction.query()
      .where("id", transactionId)
      .preload("gateway")
      .firstOrFail();

    if (transaction.status === TransactionStatus.REFUNDED) {
      throw new Error("Transaction is already refunded");
    }

    if (transaction.status !== TransactionStatus.PAID) {
      throw new Error("Only paid transactions can be refunded");
    }

    if (!transaction.externalId) {
      throw new Error("Transaction has no external gateway ID — cannot refund");
    }

    const refundResult = await this.gatewayManager.refund(
      transaction.gateway.slug,
      transaction.externalId,
    );

    if (!refundResult.success) {
      throw new Error(`Gateway refund failed: ${refundResult.message}`);
    }

    transaction.status = TransactionStatus.REFUNDED;
    await transaction.save();
    return transaction;
  }
}
