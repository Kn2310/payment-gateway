import Gateway from "App/Models/Gateway";
import StripeService from "./Gateways/StripeService";
import MercadoPagoService from "./Gateways/MercadoPagoService";
import {
  IGatewayService,
  GatewayPaymentPayload,
  GatewayPaymentResponse,
} from "Contracts/IGatewayService";
import Logger from "@ioc:Adonis/Core/Logger";

/**
 * GatewayManager — orchestrates multi-gateway fallback.
 *
 * Priority order (from DB):
 *   1. Stripe       (slug: 'stripe',      priority: 1)
 *   2. MercadoPago  (slug: 'mercadopago', priority: 2)
 *
 * To add a new gateway:
 *   1. Create a service implementing IGatewayService.
 *   2. Register it in the registry map below.
 *   3. Insert a row in the `gateways` table with the correct slug.
 */
export default class GatewayManager {
  private registry: Map<string, IGatewayService> = new Map<
    string,
    IGatewayService
  >([
    ["stripe", new StripeService()],
    ["mercadopago", new MercadoPagoService()],
  ]);

  public async charge(
    payload: GatewayPaymentPayload,
  ): Promise<{ result: GatewayPaymentResponse; gateway: Gateway }> {
    const gateways = await Gateway.query()
      .where("is_active", true)
      .orderBy("priority", "asc");

    if (gateways.length === 0) {
      throw new Error("No active gateways available");
    }

    const errors: string[] = [];

    for (const gateway of gateways) {
      const service = this.registry.get(gateway.slug);
      if (!service) {
        Logger.warn(
          `No service registered for gateway slug: "${gateway.slug}"`,
        );
        continue;
      }

      try {
        Logger.info(
          `Attempting charge on: ${gateway.name} (priority ${gateway.priority})`,
        );
        const result = await service.charge(payload);
        Logger.info(`Charge succeeded on: ${gateway.name}`);
        return { result, gateway };
      } catch (error) {
        const msg = `"${gateway.name}" failed: ${error.message}`;
        Logger.warn(msg);
        errors.push(msg);
      }
    }

    throw new Error(`All gateways failed:\n${errors.join("\n")}`);
  }

  public async refund(gatewaySlug: string, externalId: string) {
    const service = this.registry.get(gatewaySlug);
    if (!service) {
      throw new Error(`No service registered for gateway slug: ${gatewaySlug}`);
    }
    return service.refund(externalId);
  }
}
