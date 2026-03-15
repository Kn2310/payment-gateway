import { HttpContextContract } from "@ioc:Adonis/Core/HttpContext";
import { schema, rules } from "@ioc:Adonis/Core/Validator";
import Gateway from "App/Models/Gateway";

export default class GatewaysController {
  public async index({ response }: HttpContextContract) {
    const gateways = await Gateway.query().orderBy("priority", "asc");
    return response.ok(gateways);
  }

  public async toggleActive({ params, response }: HttpContextContract) {
    const gateway = await Gateway.findOrFail(params.id);
    gateway.isActive = !gateway.isActive;
    await gateway.save();
    return response.ok({
      message: `Gateway "${gateway.name}" is now ${gateway.isActive ? "active" : "inactive"}`,
      gateway,
    });
  }

  public async updatePriority({
    params,
    request,
    response,
  }: HttpContextContract) {
    const prioritySchema = schema.create({
      priority: schema.number([rules.unsigned(), rules.range(1, 999)]),
    });

    const { priority } = await request.validate({ schema: prioritySchema });
    const gateway = await Gateway.findOrFail(params.id);
    gateway.priority = priority;
    await gateway.save();

    return response.ok({ message: "Priority updated", gateway });
  }
}
