import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";
import Client from "App/Models/Client";

export default class ClientsController {
  public async index({ response }: HttpContextContract) {
    const clients = await Client.query().orderBy("name", "asc");
    return response.ok(clients);
  }

  public async show({ params, response }: HttpContextContract) {
    const client = await Client.query()
      .where("id", params.id)
      .preload("transactions", (q) => {
        q.preload("gateway")
          .preload("products", (pq) =>
            pq.pivotColumns(["quantity", "unit_amount"]),
          )
          .orderBy("created_at", "desc");
      })
      .firstOrFail();

    return response.ok(client);
  }
}
